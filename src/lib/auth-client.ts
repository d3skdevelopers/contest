import { NextAuthOptions } from 'next-auth';
import GitHubProvider from 'next-auth/providers/github';
import { PrismaAdapter } from '@auth/prisma-adapter';
import { prisma } from './database';

// Generate a random animal alias
function generateAnimalAlias(): string {
  const animals = [
    'swift', 'clever', 'brave', 'wise', 'agile', 'curious', 'patient', 'energetic',
    'majestic', 'playful', 'silent', 'colorful', 'gentle', 'strong', 'noble'
  ];
  const creatures = [
    'fox', 'raven', 'bear', 'owl', 'panther', 'raccoon', 'turtle', 'squirrel',
    'eagle', 'otter', 'wolf', 'parrot', 'deer', 'buffalo', 'lion'
  ];
  
  const animal = animals[Math.floor(Math.random() * animals.length)];
  const creature = creatures[Math.floor(Math.random() * creatures.length)];
  const randomNum = Math.floor(Math.random() * 1000);
  
  return `${animal}_${creature}_${randomNum}`;
}

export const authOptions: NextAuthOptions = {
  adapter: PrismaAdapter(prisma),
  providers: [
    GitHubProvider({
      clientId: process.env.GITHUB_CLIENT_ID!,
      clientSecret: process.env.GITHUB_CLIENT_SECRET!,
      profile(profile) {
        return {
          id: profile.id.toString(),
          name: profile.name || profile.login,
          email: profile.email,
          image: profile.avatar_url,
          animalAlias: generateAnimalAlias(),
        };
      },
    }),
  ],
  session: {
    strategy: 'jwt',
    maxAge: 7 * 24 * 60 * 60, // 7 days
  },
  jwt: {
    maxAge: 7 * 24 * 60 * 60, // 7 days
  },
  callbacks: {
    async jwt({ token, user, account }) {
      if (user) {
        token.id = user.id;
        token.animalAlias = (user as any).animalAlias;
        token.isAdmin = (user as any).isAdmin;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.animalAlias = token.animalAlias as string;
        session.user.isAdmin = token.isAdmin as boolean;
      }
      return session;
    },
    async signIn({ user, account, profile }) {
      try {
        // Update last login time
        await prisma.user.update({
          where: { id: user.id },
          data: { lastLoginAt: new Date() },
        });

        // Log audit
        await prisma.auditLog.create({
          data: {
            action: 'LOGIN',
            userId: user.id,
            ipAddress: 'unknown', // Will be set by middleware
            userAgent: 'unknown',
            newData: JSON.stringify({ provider: account?.provider }),
          },
        });

        return true;
      } catch (error) {
        console.error('Error in signIn callback:', error);
        return false;
      }
    },
  },
  pages: {
    signIn: '/auth/signin',
    error: '/auth/error',
  },
  events: {
    async signOut({ token }) {
      if (token?.sub) {
        await prisma.auditLog.create({
          data: {
            action: 'LOGOUT',
            userId: token.sub,
            ipAddress: 'unknown',
            userAgent: 'unknown',
          },
        });
      }
    },
  },
};

// Type extensions
declare module 'next-auth' {
  interface Session {
    user: {
      id: string;
      name?: string | null;
      email?: string | null;
      image?: string | null;
      animalAlias: string;
      isAdmin: boolean;
    };
  }

  interface User {
    animalAlias: string;
    isAdmin: boolean;
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    id: string;
    animalAlias: string;
    isAdmin: boolean;
  }
}

// Helper functions
export async function requireAuth() {
  const { getServerSession } = await import('next-auth');
  const session = await getServerSession(authOptions);
  
  if (!session) {
    throw new Error('Unauthorized');
  }
  
  return session;
}

export async function requireAdmin() {
  const session = await requireAuth();
  
  if (!session.user.isAdmin) {
    throw new Error('Forbidden: Admin access required');
  }
  
  return session;
}
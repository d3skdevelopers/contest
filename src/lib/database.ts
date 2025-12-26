import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma = globalForPrisma.prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;

// Helper functions for common operations
export const database = {
  // User operations
  async getUserById(id: string) {
    return prisma.user.findUnique({
      where: { id },
      include: {
        submissions: {
          take: 10,
          orderBy: { createdAt: 'desc' },
          include: { challenge: true },
        },
      },
    });
  },

  async getUserByEmail(email: string) {
    return prisma.user.findUnique({ where: { email } });
  },

  async getUserByGithubId(githubId: string) {
    return prisma.user.findUnique({ where: { githubId } });
  },

  async createUser(data: {
    githubId: string;
    email: string;
    name: string;
    image: string;
    animalAlias: string;
  }) {
    return prisma.user.create({
      data: {
        ...data,
        acceptedTermsAt: new Date(),
        acceptedPrivacyAt: new Date(),
      },
    });
  },

  // Challenge operations
  async getChallenges(options?: {
    publishedOnly?: boolean;
    limit?: number;
    offset?: number;
    category?: string;
    difficulty?: string;
  }) {
    const {
      publishedOnly = true,
      limit = 20,
      offset = 0,
      category,
      difficulty,
    } = options || {};

    const where = {
      isPublished: publishedOnly ? true : undefined,
      deletedAt: null,
      ...(category && { category }),
      ...(difficulty && { difficulty }),
    };

    const [challenges, total] = await Promise.all([
      prisma.challenge.findMany({
        where,
        take: limit,
        skip: offset,
        orderBy: { startDate: 'desc' },
        include: {
          _count: {
            select: { submissions: true },
          },
        },
      }),
      prisma.challenge.count({ where }),
    ]);

    return { challenges, total };
  },

  async getChallengeById(id: string) {
    return prisma.challenge.findUnique({
      where: { id, deletedAt: null },
      include: {
        submissions: {
          take: 10,
          orderBy: { score: 'desc' },
          include: { user: true },
        },
        _count: {
          select: { submissions: true },
        },
      },
    });
  },

  async getChallengeBySlug(slug: string) {
    return prisma.challenge.findUnique({
      where: { slug, deletedAt: null },
    });
  },

  async createChallenge(data: {
    title: string;
    description: string;
    problemStatement: string;
    difficulty: string;
    category: string;
    prizeAmount: number;
    startDate: Date;
    endDate: Date;
    slug: string;
    tags: string[];
    languages: string[];
    testCases: any;
    solutionTemplate?: string;
    timeLimit?: number;
    memoryLimit?: number;
  }) {
    return prisma.challenge.create({
      data: {
        ...data,
        isPublished: false,
      },
    });
  },

  // Submission operations
  async createSubmission(data: {
    code: string;
    language: string;
    userId: string;
    challengeId: string;
    files?: any[];
  }) {
    return prisma.submission.create({
      data: {
        ...data,
        status: 'pending',
      },
    });
  },

  async getSubmissions(options?: {
    userId?: string;
    challengeId?: string;
    limit?: number;
    offset?: number;
  }) {
    const { userId, challengeId, limit = 50, offset = 0 } = options || {};

    const where = {
      ...(userId && { userId }),
      ...(challengeId && { challengeId }),
    };

    const [submissions, total] = await Promise.all([
      prisma.submission.findMany({
        where,
        take: limit,
        skip: offset,
        orderBy: { createdAt: 'desc' },
        include: {
          user: true,
          challenge: true,
        },
      }),
      prisma.submission.count({ where }),
    ]);

    return { submissions, total };
  },

  // Leaderboard operations
  async getLeaderboard(options?: { limit?: number; offset?: number }) {
    const { limit = 100, offset = 0 } = options || {};

    // Using raw query for materialized view
    const leaderboard = await prisma.$queryRaw`
      SELECT 
        l."animalAlias",
        l."image",
        l."challengesParticipated",
        l."totalSubmissions",
        l."totalScore",
        l."bestScore",
        l."excellentSubmissions",
        u."hiredAt"
      FROM "Leaderboard" l
      JOIN "User" u ON l.id = u.id
      WHERE u."isBanned" = false
      ORDER BY l."totalScore" DESC
      LIMIT ${limit}
      OFFSET ${offset}
    `;

    const total = await prisma.$queryRaw`
      SELECT COUNT(*) as count FROM "Leaderboard"
    `;

    return {
      leaderboard,
      total: parseInt(total[0].count),
    };
  },

  // Statistics operations
  async getPlatformStats() {
    const [
      totalUsers,
      activeUsers,
      hiredUsers,
      totalChallenges,
      activeChallenges,
      totalSubmissions,
      successfulSubmissions,
      totalPrizeMoney,
      totalPayments,
      averageRating,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { isActive: true } }),
      prisma.user.count({ where: { hiredAt: { not: null } } }),
      prisma.challenge.count({ where: { deletedAt: null } }),
      prisma.challenge.count({
        where: {
          deletedAt: null,
          isPublished: true,
          endDate: { gt: new Date() },
        },
      }),
      prisma.submission.count(),
      prisma.submission.count({ where: { status: 'success' } }),
      prisma.payment.aggregate({
        _sum: { amount: true },
        where: { status: 'completed' },
      }),
      prisma.payment.count({ where: { status: 'completed' } }),
      prisma.survey.aggregate({ _avg: { rating: true } }),
    ]);

    return {
      totalUsers,
      activeUsers,
      hiredUsers,
      totalChallenges,
      activeChallenges,
      totalSubmissions,
      successfulSubmissions,
      totalPrizeMoney: totalPrizeMoney._sum.amount || 0,
      totalPayments,
      averageRating: averageRating._avg.rating || 0,
    };
  },

  // Audit logging
  async logAudit(data: {
    action: string;
    userId?: string;
    tableName?: string;
    recordId?: string;
    oldData?: any;
    newData?: any;
    ipAddress?: string;
    userAgent?: string;
  }) {
    return prisma.auditLog.create({
      data: {
        ...data,
        oldData: data.oldData ? JSON.stringify(data.oldData) : null,
        newData: data.newData ? JSON.stringify(data.newData) : null,
      },
    });
  },

  // Rate limiting
  async checkRateLimit(key: string, type: string, limit: number, windowMs: number) {
    const now = new Date();
    const resetAt = new Date(now.getTime() + windowMs);

    const existing = await prisma.rateLimit.findUnique({
      where: { key_type: { key, type } },
    });

    if (!existing) {
      await prisma.rateLimit.create({
        data: { key, type, count: 1, resetAt },
      });
      return { limited: false, remaining: limit - 1 };
    }

    if (existing.resetAt < now) {
      await prisma.rateLimit.update({
        where: { id: existing.id },
        data: { count: 1, resetAt },
      });
      return { limited: false, remaining: limit - 1 };
    }

    if (existing.count >= limit) {
      return { limited: true, remaining: 0 };
    }

    await prisma.rateLimit.update({
      where: { id: existing.id },
      data: { count: { increment: 1 } },
    });

    return { limited: false, remaining: limit - existing.count - 1 };
  },
};
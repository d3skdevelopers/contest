import { PrismaClient } from '@prisma/client';
import { hash } from 'argon2';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting database seeding...');

  // Clear existing data
  await prisma.auditLog.deleteMany();
  await prisma.survey.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.submission.deleteMany();
  await prisma.challenge.deleteMany();
  await prisma.user.deleteMany();
  await prisma.rateLimit.deleteMany();

  // Create admin user
  const admin = await prisma.user.create({
    data: {
      email: 'admin@d3skdevelopers.com',
      name: 'Admin User',
      animalAlias: 'admin_lion',
      bio: 'System administrator',
      isAdmin: true,
      adminLevel: 3,
      acceptedTermsAt: new Date(),
      acceptedPrivacyAt: new Date(),
    },
  });

  console.log(`👑 Created admin user: ${admin.animalAlias}`);

  // Create sample users
  const animalAliases = [
    'swift_fox', 'clever_raven', 'brave_bear', 'wise_owl', 'agile_panther',
    'curious_raccoon', 'patient_turtle', 'energetic_squirrel', 'majestic_eagle',
    'playful_otter', 'silent_wolf', 'colorful_parrot', 'gentle_deer', 'strong_buffalo'
  ];

  const users = [];
  for (let i = 0; i < animalAliases.length; i++) {
    const user = await prisma.user.create({
      data: {
        email: `user${i + 1}@example.com`,
        name: `User ${i + 1}`,
        animalAlias: animalAliases[i],
        bio: `A passionate developer who loves ${['React', 'Python', 'Rust', 'Go'][i % 4]}`,
        location: ['San Francisco', 'New York', 'London', 'Tokyo', 'Berlin'][i % 5],
        acceptedTermsAt: new Date(),
        acceptedPrivacyAt: new Date(),
        marketingOptIn: Math.random() > 0.5,
      },
    });
    users.push(user);
  }

  console.log(`👥 Created ${users.length} sample users`);

  // Create challenges
  const challenges = [
    {
      title: 'Optimize Image Compression Algorithm',
      description: 'Create an algorithm that compresses images while maintaining quality',
      problemStatement: 'Implement an image compression algorithm that achieves at least 50% compression ratio while maintaining PSNR > 30dB. Your solution will be tested on a set of sample images.',
      difficulty: 'hard',
      category: 'algorithms',
      prizeAmount: 5000,
      startDate: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000), // 7 days ago
      endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days from now
      slug: 'optimize-image-compression',
      tags: ['algorithms', 'compression', 'computer-vision'],
      languages: ['python', 'javascript', 'rust'],
      testCases: JSON.stringify([
        { input: 'sample1.jpg', expectedSize: 102400, maxSize: 51200 },
        { input: 'sample2.png', expectedSize: 204800, maxSize: 102400 },
      ]),
      isPublished: true,
      publishedAt: new Date(),
    },
    {
      title: 'Build Real-time Dashboard',
      description: 'Create a dashboard that displays live data from multiple sources',
      problemStatement: 'Build a React dashboard that displays real-time metrics from a WebSocket connection. The dashboard should update without page refresh and handle connection drops gracefully.',
      difficulty: 'medium',
      category: 'web',
      prizeAmount: 2500,
      startDate: new Date(),
      endDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
      slug: 'build-real-time-dashboard',
      tags: ['react', 'websocket', 'dashboard', 'real-time'],
      languages: ['javascript', 'typescript'],
      testCases: JSON.stringify([
        { input: 'ws://test-server/data', expectedUpdates: 100, timeout: 5000 },
      ]),
      isPublished: true,
      publishedAt: new Date(),
    },
    {
      title: 'Implement Secure Authentication',
      description: 'Build a secure authentication system with OAuth2 and JWT',
      problemStatement: 'Implement a secure authentication system that supports GitHub OAuth, JWT tokens, refresh tokens, and rate limiting. The system must be resilient to common attacks.',
      difficulty: 'medium',
      category: 'security',
      prizeAmount: 3000,
      startDate: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
      endDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      slug: 'implement-secure-authentication',
      tags: ['security', 'authentication', 'oauth', 'jwt'],
      languages: ['typescript', 'python', 'go'],
      testCases: JSON.stringify([
        { description: 'Should reject invalid tokens', expected: '401' },
        { description: 'Should rate limit after 10 attempts', expected: '429' },
      ]),
      isPublished: true,
      publishedAt: new Date(),
    },
  ];

  const createdChallenges = [];
  for (const challengeData of challenges) {
    const challenge = await prisma.challenge.create({
      data: challengeData,
    });
    createdChallenges.push(challenge);
  }

  console.log(`🎯 Created ${createdChallenges.length} challenges`);

  // Create submissions
  const submissions = [];
  for (const user of users) {
    for (const challenge of createdChallenges) {
      // Each user submits to some challenges
      if (Math.random() > 0.6) {
        const score = Math.random() * 100;
        const submission = await prisma.submission.create({
          data: {
            code: `// Solution by ${user.animalAlias}\nfunction solve() {\n  return "Hello, World!";\n}`,
            language: challenge.languages[0],
            status: score > 60 ? 'success' : 'failed',
            score: score > 60 ? score : null,
            executionTime: Math.floor(Math.random() * 1000) + 100,
            memoryUsage: Math.floor(Math.random() * 51200) + 1024,
            testResults: JSON.stringify([
              { test: 'Test 1', passed: score > 60, time: 100 },
              { test: 'Test 2', passed: score > 70, time: 150 },
            ]),
            userId: user.id,
            challengeId: challenge.id,
          },
        });
        submissions.push(submission);

        // Create payment for some successful submissions
        if (score > 80 && challenge.id === createdChallenges[0].id) {
          await prisma.payment.create({
            data: {
              amount: challenge.prizeAmount * 0.8, // 80% of prize
              currency: 'USD',
              status: 'completed',
              type: 'prize',
              stripePaymentId: `pi_${Math.random().toString(36).substr(2, 10)}`,
              receiptUrl: 'https://receipt.stripe.com/test',
              userId: user.id,
              challengeId: challenge.id,
              paidAt: new Date(),
            },
          });
        }
      }
    }
  }

  console.log(`📝 Created ${submissions.length} submissions`);

  // Create surveys
  const surveyCategories = ['platform', 'challenge', 'payment', 'support'];
  for (const user of users.slice(0, 5)) {
    for (const category of surveyCategories) {
      await prisma.survey.create({
        data: {
          rating: Math.floor(Math.random() * 5) + 1,
          feedback: `Great ${category} experience!`,
          category,
          userId: user.id,
          challengeId: Math.random() > 0.5 ? createdChallenges[0].id : null,
        },
      });
    }
  }

  console.log(`📊 Created survey responses`);

  // Create audit logs
  await prisma.auditLog.create({
    data: {
      action: 'SEED_DATABASE',
      tableName: 'all',
      userId: admin.id,
      ipAddress: '127.0.0.1',
      userAgent: 'seed-script',
      newData: JSON.stringify({ seedTimestamp: new Date().toISOString() }),
    },
  });

  console.log('✅ Database seeding completed!');
  console.log('\n📊 Summary:');
  console.log(`   Users: ${users.length + 1} (1 admin + ${users.length} regular)`);
  console.log(`   Challenges: ${createdChallenges.length}`);
  console.log(`   Submissions: ${submissions.length}`);
  console.log(`   Admin login: admin@d3skdevelopers.com / admin_lion`);
}

main()
  .catch((e) => {
    console.error('❌ Seeding failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
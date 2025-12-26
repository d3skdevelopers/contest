#!/usr/bin/env tsx

/**
 * Database Seeding Script
 * 
 * Usage:
 * npm run db:seed       - Seed with sample data
 * npm run db:reset      - Reset and seed database
 * 
 * Environment variables required:
 * - DATABASE_URL
 */

import { PrismaClient } from '@prisma/client';
import { hash } from 'argon2';
import { faker } from '@faker-js/faker';

const prisma = new PrismaClient();

// Animal aliases for users
const ANIMAL_ADJECTIVES = [
  'Swift', 'Clever', 'Brave', 'Wise', 'Agile', 'Curious', 'Patient', 'Energetic',
  'Majestic', 'Playful', 'Silent', 'Colorful', 'Gentle', 'Strong', 'Noble',
  'Fierce', 'Graceful', 'Mighty', 'Quick', 'Bright'
];

const ANIMAL_NOUNS = [
  'Fox', 'Raven', 'Bear', 'Owl', 'Panther', 'Raccoon', 'Turtle', 'Squirrel',
  'Eagle', 'Otter', 'Wolf', 'Parrot', 'Deer', 'Buffalo', 'Lion', 'Tiger',
  'Leopard', 'Hawk', 'Falcon', 'Dolphin'
];

function generateAnimalAlias(): string {
  const adjective = ANIMAL_ADJECTIVES[Math.floor(Math.random() * ANIMAL_ADJECTIVES.length)];
  const noun = ANIMAL_NOUNS[Math.floor(Math.random() * ANIMAL_NOUNS.length)];
  const randomNum = Math.floor(Math.random() * 1000);
  return `${adjective.toLowerCase()}_${noun.toLowerCase()}_${randomNum}`;
}

function generateChallengeSlug(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .trim();
}

async function clearDatabase() {
  console.log('🧹 Clearing existing data...');
  
  // Delete in correct order due to foreign key constraints
  await prisma.auditLog.deleteMany();
  await prisma.survey.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.submission.deleteMany();
  await prisma.challenge.deleteMany();
  await prisma.user.deleteMany();
  await prisma.rateLimit.deleteMany();
  
  console.log('✅ Database cleared');
}

async function createAdminUser() {
  console.log('👑 Creating admin user...');
  
  const admin = await prisma.user.create({
    data: {
      email: 'admin@d3skdevelopers.com',
      name: 'Admin User',
      animalAlias: 'admin_lion',
      bio: 'System administrator of D3SK Developers Platform',
      location: 'San Francisco, CA',
      website: 'https://d3skdevelopers.com',
      twitter: 'd3skdevelopers',
      linkedin: 'company/d3skdevelopers',
      isAdmin: true,
      adminLevel: 3,
      acceptedTermsAt: new Date(),
      acceptedPrivacyAt: new Date(),
      marketingOptIn: true,
      lastLoginAt: new Date(),
    },
  });
  
  console.log(`✅ Admin user created: ${admin.animalAlias} (${admin.email})`);
  return admin;
}

async function createSampleUsers(count: number = 50) {
  console.log(`👥 Creating ${count} sample users...`);
  
  const users = [];
  const usedEmails = new Set<string>();
  const usedAliases = new Set<string>();
  
  for (let i = 0; i < count; i++) {
    let email: string;
    do {
      email = faker.internet.email();
    } while (usedEmails.has(email));
    usedEmails.add(email);
    
    let alias: string;
    do {
      alias = generateAnimalAlias();
    } while (usedAliases.has(alias));
    usedAliases.add(alias);
    
    const user = await prisma.user.create({
      data: {
        email,
        name: faker.person.fullName(),
        animalAlias: alias,
        bio: faker.person.bio(),
        location: `${faker.location.city()}, ${faker.location.country()}`,
        website: Math.random() > 0.7 ? faker.internet.url() : null,
        twitter: Math.random() > 0.8 ? faker.internet.username() : null,
        linkedin: Math.random() > 0.8 ? `linkedin.com/in/${faker.internet.username()}` : null,
        acceptedTermsAt: faker.date.past(),
        acceptedPrivacyAt: faker.date.past(),
        marketingOptIn: Math.random() > 0.3,
        lastLoginAt: faker.date.recent(),
        isActive: Math.random() > 0.1, // 90% active
        hiredAt: Math.random() > 0.9 ? faker.date.recent() : null, // 10% hired
        hiredBy: Math.random() > 0.9 ? faker.company.name() : null,
      },
    });
    
    users.push(user);
    
    // Progress indicator
    if ((i + 1) % 10 === 0) {
      console.log(`  Created ${i + 1}/${count} users...`);
    }
  }
  
  console.log(`✅ ${users.length} sample users created`);
  return users;
}

async function createSampleChallenges(count: number = 10) {
  console.log(`🎯 Creating ${count} sample challenges...`);
  
  const categories = ['web', 'mobile', 'ai', 'blockchain', 'devops', 'security', 'algorithms', 'data-science'];
  const difficulties = ['easy', 'medium', 'hard', 'expert'];
  const languages = ['javascript', 'typescript', 'python', 'go', 'rust', 'cpp', 'java'];
  
  const challenges = [];
  
  for (let i = 0; i < count; i++) {
    const title = faker.company.catchPhrase();
    const slug = generateChallengeSlug(title);
    const category = categories[Math.floor(Math.random() * categories.length)];
    const difficulty = difficulties[Math.floor(Math.random() * difficulties.length)];
    const prizeAmount = faker.number.float({ min: 500, max: 10000, precision: 100 });
    
    const startDate = faker.date.soon({ days: 7 });
    const endDate = faker.date.future({ years: 1, refDate: startDate });
    
    // Generate test cases
    const testCases = Array.from({ length: faker.number.int({ min: 3, max: 10 }) }, (_, j) => ({
      input: faker.string.alphanumeric(10),
      expected: faker.string.alphanumeric(10),
      description: `Test case ${j + 1}`,
      hidden: Math.random() > 0.7,
    }));
    
    // Generate solution template
    const solutionTemplate = `// Solution for: ${title}
function solve(input) {
  // Your implementation here
  return input;
}

module.exports = { solve };`;
    
    const challenge = await prisma.challenge.create({
      data: {
        title,
        description: faker.lorem.paragraph(),
        problemStatement: faker.lorem.paragraphs(3),
        difficulty,
        category,
        prizeAmount,
        prizeCurrency: 'USD',
        startDate,
        endDate,
        slug,
        tags: [category, difficulty, ...faker.word.words(3).split(' ')],
        languages: faker.helpers.arrayElements(languages, { min: 2, max: 4 }),
        testCases: JSON.stringify(testCases),
        solutionTemplate,
        timeLimit: faker.number.int({ min: 10, max: 60 }),
        memoryLimit: faker.number.int({ min: 128, max: 1024 }),
        isPublished: Math.random() > 0.2, // 80% published
        publishedAt: Math.random() > 0.2 ? faker.date.past() : null,
        views: faker.number.int({ min: 100, max: 10000 }),
        likes: faker.number.int({ min: 10, max: 500 }),
        gradingType: faker.helpers.arrayElement(['automatic', 'manual', 'hybrid']),
      },
    });
    
    challenges.push(challenge);
    
    // Progress indicator
    if ((i + 1) % 2 === 0) {
      console.log(`  Created ${i + 1}/${count} challenges...`);
    }
  }
  
  console.log(`✅ ${challenges.length} sample challenges created`);
  return challenges;
}

async function createSampleSubmissions(users: any[], challenges: any[], count: number = 200) {
  console.log(`📝 Creating ${count} sample submissions...`);
  
  const submissions = [];
  const statuses = ['pending', 'running', 'success', 'failed', 'error'];
  
  for (let i = 0; i < count; i++) {
    const user = users[Math.floor(Math.random() * users.length)];
    const challenge = challenges[Math.floor(Math.random() * challenges.length)];
    
    // Skip if challenge not published or not active
    if (!challenge.isPublished) continue;
    
    const status = statuses[Math.floor(Math.random() * statuses.length)];
    const score = status === 'success' ? faker.number.float({ min: 60, max: 100, precision: 0.1 }) : null;
    
    const code = `// Submission by ${user.animalAlias}
// Challenge: ${challenge.title}

function solve(input) {
  // Solution implementation
  ${faker.lorem.sentence()}
  return input;
}

module.exports = { solve };`;
    
    const submission = await prisma.submission.create({
      data: {
        code,
        language: challenge.languages[0],
        status,
        score,
        executionTime: status === 'success' ? faker.number.int({ min: 100, max: 5000 }) : null,
        memoryUsage: status === 'success' ? faker.number.int({ min: 1024, max: 51200 }) : null,
        testResults: status === 'success' ? JSON.stringify([
          { test: 'Test 1', passed: true, time: 100 },
          { test: 'Test 2', passed: true, time: 150 },
          { test: 'Test 3', passed: Math.random() > 0.2, time: 200 },
        ]) : null,
        errorMessage: status === 'error' ? faker.lorem.sentence() : null,
        userId: user.id,
        challengeId: challenge.id,
        gradedAt: status !== 'pending' ? faker.date.recent() : null,
        gradedBy: status !== 'pending' ? (Math.random() > 0.5 ? 'system' : 'admin') : null,
      },
    });
    
    submissions.push(submission);
    
    // Progress indicator
    if ((i + 1) % 50 === 0) {
      console.log(`  Created ${i + 1}/${count} submissions...`);
    }
  }
  
  console.log(`✅ ${submissions.length} sample submissions created`);
  return submissions;
}

async function createSamplePayments(users: any[], challenges: any[], count: number = 50) {
  console.log(`💰 Creating ${count} sample payments...`);
  
  const payments = [];
  const statuses = ['pending', 'processing', 'completed', 'failed', 'refunded'];
  
  for (let i = 0; i < count; i++) {
    const user = users[Math.floor(Math.random() * users.length)];
    const challenge = challenges[Math.floor(Math.random() * challenges.length)];
    const status = statuses[Math.floor(Math.random() * statuses.length)];
    const amount = challenge.prizeAmount * faker.number.float({ min: 0.1, max: 1, precision: 0.01 });
    
    const payment = await prisma.payment.create({
      data: {
        amount,
        currency: 'USD',
        status,
        type: 'prize',
        stripePaymentId: `pi_${faker.string.alphanumeric(14).toLowerCase()}`,
        stripeCustomerId: `cus_${faker.string.alphanumeric(14).toLowerCase()}`,
        receiptUrl: status === 'completed' ? faker.internet.url() : null,
        taxAmount: amount * 0.1, // 10% tax
        userId: user.id,
        challengeId: challenge.id,
        paidAt: status === 'completed' ? faker.date.recent() : null,
      },
    });
    
    payments.push(payment);
  }
  
  console.log(`✅ ${payments.length} sample payments created`);
  return payments;
}

async function createSampleSurveys(users: any[], challenges: any[], count: number = 100) {
  console.log(`📊 Creating ${count} sample surveys...`);
  
  const surveys = [];
  const categories = ['platform', 'challenge', 'payment', 'support'];
  
  for (let i = 0; i < count; i++) {
    const user = users[Math.floor(Math.random() * users.length)];
    const challenge = Math.random() > 0.5 ? challenges[Math.floor(Math.random() * challenges.length)] : null;
    const category = categories[Math.floor(Math.random() * categories.length)];
    const rating = faker.number.int({ min: 1, max: 5 });
    
    const survey = await prisma.survey.create({
      data: {
        rating,
        feedback: faker.lorem.sentence(),
        category,
        userId: user.id,
        challengeId: challenge?.id,
      },
    });
    
    surveys.push(survey);
  }
  
  console.log(`✅ ${surveys.length} sample surveys created`);
  return surveys;
}

async function createSampleAuditLogs(users: any[], count: number = 100) {
  console.log(`📋 Creating ${count} sample audit logs...`);
  
  const actions = ['LOGIN', 'LOGOUT', 'CHALLENGE_CREATE', 'CHALLENGE_UPDATE', 'SUBMISSION_CREATE', 'PAYMENT_CREATE'];
  
  for (let i = 0; i < count; i++) {
    const user = users[Math.floor(Math.random() * users.length)];
    const action = actions[Math.floor(Math.random() * actions.length)];
    
    await prisma.auditLog.create({
      data: {
        action,
        tableName: action.includes('CHALLENGE') ? 'Challenge' : 
                  action.includes('SUBMISSION') ? 'Submission' : 
                  action.includes('PAYMENT') ? 'Payment' : null,
        userId: user.id,
        ipAddress: faker.internet.ip(),
        userAgent: faker.internet.userAgent(),
        newData: JSON.stringify({ timestamp: faker.date.recent().toISOString() }),
      },
    });
  }
  
  console.log(`✅ ${count} sample audit logs created`);
}

async function main() {
  console.log('🌱 Starting database seeding...');
  console.log('================================');
  
  try {
    // Clear existing data
    await clearDatabase();
    
    // Create data
    const admin = await createAdminUser();
    const users = await createSampleUsers(50);
    const challenges = await createSampleChallenges(10);
    const submissions = await createSampleSubmissions(users, challenges, 200);
    const payments = await createSamplePayments(users, challenges, 50);
    const surveys = await createSampleSurveys(users, challenges, 100);
    await createSampleAuditLogs([admin, ...users], 100);
    
    console.log('\n================================');
    console.log('✅ Database seeding completed!');
    console.log('\n📊 Summary:');
    console.log(`   Admin users: 1`);
    console.log(`   Regular users: ${users.length}`);
    console.log(`   Challenges: ${challenges.length}`);
    console.log(`   Submissions: ${submissions.length}`);
    console.log(`   Payments: ${payments.length}`);
    console.log(`   Surveys: ${surveys.length}`);
    console.log('\n🔑 Admin credentials:');
    console.log(`   Email: admin@d3skdevelopers.com`);
    console.log(`   Alias: admin_lion`);
    console.log('\n🚀 Next steps:');
    console.log(`   1. Run: npm run dev`);
    console.log(`   2. Visit: http://localhost:3000`);
    console.log(`   3. Login with GitHub to start`);
    
  } catch (error) {
    console.error('❌ Seeding failed:', error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

// Run the seeding
main();
import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-client';
import { database } from '@/lib/database';
import { z } from 'zod';

// Extended validation schema for admin
const adminCreateChallengeSchema = z.object({
  title: z.string().min(5).max(200),
  description: z.string().min(10).max(500),
  problemStatement: z.string().min(50),
  difficulty: z.enum(['easy', 'medium', 'hard', 'expert']),
  category: z.string().min(1),
  prizeAmount: z.number().min(0).max(50000),
  startDate: z.string().datetime(),
  endDate: z.string().datetime(),
  slug: z.string().min(3).max(100).regex(/^[a-z0-9-]+$/),
  tags: z.array(z.string()).max(10),
  languages: z.array(z.string()).min(1),
  testCases: z.any(),
  solutionTemplate: z.string().optional(),
  timeLimit: z.number().min(1).max(300).default(30),
  memoryLimit: z.number().min(64).max(2048).default(512),
  isPublished: z.boolean().default(false),
  maxParticipants: z.number().optional().nullable(),
  gradingType: z.enum(['automatic', 'manual', 'hybrid']).default('automatic'),
});

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    
    // Check admin access
    if (!session?.user.isAdmin) {
      return NextResponse.json(
        { success: false, error: 'Admin access required' },
        { status: 403 }
      );
    }
    
    // Check admin level
    if (session.user.adminLevel && session.user.adminLevel < 2) {
      return NextResponse.json(
        { success: false, error: 'Insufficient admin privileges' },
        { status: 403 }
      );
    }
    
    const body = await request.json();
    
    // Validate input
    const validationResult = adminCreateChallengeSchema.safeParse(body);
    if (!validationResult.success) {
      return NextResponse.json(
        { 
          success: false, 
          error: 'Validation failed',
          details: validationResult.error.errors 
        },
        { status: 400 }
      );
    }
    
    const data = validationResult.data;
    
    // Check if slug already exists
    const existingChallenge = await database.getChallengeBySlug(data.slug);
    if (existingChallenge) {
      return NextResponse.json(
        { success: false, error: 'Slug already exists' },
        { status: 400 }
      );
    }
    
    // Check dates
    const startDate = new Date(data.startDate);
    const endDate = new Date(data.endDate);
    
    if (endDate <= startDate) {
      return NextResponse.json(
        { success: false, error: 'End date must be after start date' },
        { status: 400 }
      );
    }
    
    // Create challenge with admin options
    const challenge = await database.prisma.challenge.create({
      data: {
        title: data.title,
        description: data.description,
        problemStatement: data.problemStatement,
        difficulty: data.difficulty,
        category: data.category,
        prizeAmount: data.prizeAmount,
        startDate,
        endDate,
        slug: data.slug,
        tags: data.tags,
        languages: data.languages,
        testCases: JSON.stringify(data.testCases),
        solutionTemplate: data.solutionTemplate,
        timeLimit: data.timeLimit,
        memoryLimit: data.memoryLimit,
        isPublished: data.isPublished,
        maxParticipants: data.maxParticipants,
        gradingType: data.gradingType,
        publishedAt: data.isPublished ? new Date() : null,
      },
    });
    
    // Log audit
    await database.logAudit({
      action: 'ADMIN_CHALLENGE_CREATE',
      userId: session.user.id,
      tableName: 'Challenge',
      recordId: challenge.id,
      newData: {
        title: challenge.title,
        prizeAmount: challenge.prizeAmount,
        slug: challenge.slug,
        isPublished: challenge.isPublished,
      },
      ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
      userAgent: request.headers.get('user-agent') || 'unknown',
    });
    
    return NextResponse.json({
      success: true,
      data: challenge,
      message: 'Challenge created successfully',
    });
    
  } catch (error: any) {
    console.error('Admin create challenge error:', error);
    
    // Handle unique constraint errors
    if (error.code === 'P2002') {
      return NextResponse.json(
        { success: false, error: 'Challenge with this slug already exists' },
        { status: 400 }
      );
    }
    
    return NextResponse.json(
      { success: false, error: 'Failed to create challenge' },
      { status: 500 }
    );
  }
}

// Get all challenges (including drafts) for admin
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    
    // Check admin access
    if (!session?.user.isAdmin) {
      return NextResponse.json(
        { success: false, error: 'Admin access required' },
        { status: 403 }
      );
    }
    
    const searchParams = request.nextUrl.searchParams;
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '20');
    const status = searchParams.get('status') || 'all';
    const offset = (page - 1) * limit;
    
    // Build filter
    const where: any = {
      deletedAt: null,
    };
    
    if (status === 'draft') {
      where.isPublished = false;
    } else if (status === 'published') {
      where.isPublished = true;
    } else if (status === 'active') {
      where.isPublished = true;
      where.startDate = { lte: new Date() };
      where.endDate = { gte: new Date() };
    } else if (status === 'past') {
      where.isPublished = true;
      where.endDate = { lt: new Date() };
    }
    
    // Get challenges with detailed stats
    const [challenges, total] = await Promise.all([
      database.prisma.challenge.findMany({
        where,
        take: limit,
        skip: offset,
        orderBy: { createdAt: 'desc' },
        include: {
          _count: {
            select: {
              submissions: true,
            },
          },
          submissions: {
            take: 1,
            orderBy: { score: 'desc' },
            include: {
              user: {
                select: {
                  animalAlias: true,
                },
              },
            },
          },
        },
      }),
      database.prisma.challenge.count({ where }),
    ]);
    
    // Format response with admin data
    const formattedChallenges = challenges.map(challenge => ({
      ...challenge,
      topSubmission: challenge.submissions[0] || null,
      submissions: undefined, // Remove full submissions array
    }));
    
    return NextResponse.json({
      success: true,
      data: {
        challenges: formattedChallenges,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
          hasNext: offset + limit < total,
          hasPrev: page > 1,
        },
      },
    });
    
  } catch (error: any) {
    console.error('Admin get challenges error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch challenges' },
      { status: 500 }
    );
  }
}
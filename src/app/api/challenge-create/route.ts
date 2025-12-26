import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-client';
import { database } from '@/lib/database';
import { z } from 'zod';

// Validation schema
const createChallengeSchema = z.object({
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
    
    const body = await request.json();
    
    // Validate input
    const validationResult = createChallengeSchema.safeParse(body);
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
    
    if (startDate < new Date()) {
      return NextResponse.json(
        { success: false, error: 'Start date cannot be in the past' },
        { status: 400 }
      );
    }
    
    // Create challenge
    const challenge = await database.createChallenge({
      ...data,
      startDate,
      endDate,
      testCases: JSON.stringify(data.testCases),
    });
    
    // Log audit
    await database.logAudit({
      action: 'CHALLENGE_CREATE',
      userId: session.user.id,
      tableName: 'Challenge',
      recordId: challenge.id,
      newData: {
        title: challenge.title,
        prizeAmount: challenge.prizeAmount,
        slug: challenge.slug,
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
    console.error('Create challenge error:', error);
    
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
import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-client';
import { database } from '@/lib/database';
import { gradeSubmission } from '@/lib/grading-docker';
import { z } from 'zod';

// Validation schema
const createSubmissionSchema = z.object({
  challengeId: z.string().min(1),
  code: z.string().min(1).max(100000),
  language: z.enum(['javascript', 'typescript', 'python', 'go', 'rust', 'cpp', 'java']),
  files: z.array(z.object({
    name: z.string(),
    content: z.string(),
  })).optional(),
});

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session?.user.id) {
      return NextResponse.json(
        { success: false, error: 'Authentication required' },
        { status: 401 }
      );
    }
    
    const body = await request.json();
    
    // Validate input
    const validationResult = createSubmissionSchema.safeParse(body);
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
    
    const { challengeId, code, language, files } = validationResult.data;
    
    // Check rate limiting (max 10 submissions per hour)
    const rateLimit = await database.checkRateLimit(
      session.user.id,
      'submission',
      10,
      60 * 60 * 1000 // 1 hour
    );
    
    if (rateLimit.limited) {
      return NextResponse.json(
        { 
          success: false, 
          error: 'Rate limit exceeded. Please try again later.' 
        },
        { status: 429 }
      );
    }
    
    // Get challenge
    const challenge = await database.getChallengeById(challengeId);
    if (!challenge) {
      return NextResponse.json(
        { success: false, error: 'Challenge not found' },
        { status: 404 }
      );
    }
    
    // Check if challenge is active
    const now = new Date();
    if (!challenge.isPublished || now < challenge.startDate || now > challenge.endDate) {
      return NextResponse.json(
        { success: false, error: 'Challenge is not active' },
        { status: 400 }
      );
    }
    
    // Check if language is supported
    if (!challenge.languages.includes(language)) {
      return NextResponse.json(
        { success: false, error: `Language ${language} is not supported for this challenge` },
        { status: 400 }
      );
    }
    
    // Check if user already has a successful submission
    const existingSubmission = await database.prisma.submission.findFirst({
      where: {
        userId: session.user.id,
        challengeId: challenge.id,
        status: 'success',
      },
    });
    
    if (existingSubmission && challenge.maxParticipants) {
      return NextResponse.json(
        { success: false, error: 'You have already submitted a successful solution' },
        { status: 400 }
      );
    }
    
    // Create submission
    const submission = await database.createSubmission({
      code,
      language,
      userId: session.user.id,
      challengeId: challenge.id,
      files,
    });
    
    // Log audit
    await database.logAudit({
      action: 'SUBMISSION_CREATE',
      userId: session.user.id,
      tableName: 'Submission',
      recordId: submission.id,
      newData: {
        challengeId: challenge.id,
        language,
        codeLength: code.length,
      },
      ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
      userAgent: request.headers.get('user-agent') || 'unknown',
    });
    
    // Start grading in background (non-blocking)
    gradeSubmission(submission.id).catch(error => {
      console.error('Background grading failed:', error);
    });
    
    return NextResponse.json({
      success: true,
      data: {
        submissionId: submission.id,
        status: submission.status,
        message: 'Submission received and queued for grading',
      },
    });
    
  } catch (error: any) {
    console.error('Create submission error:', error);
    
    if (error.code === 'P2002') {
      return NextResponse.json(
        { success: false, error: 'You have already submitted to this challenge' },
        { status: 400 }
      );
    }
    
    return NextResponse.json(
      { success: false, error: 'Failed to create submission' },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    const searchParams = request.nextUrl.searchParams;
    
    if (!session?.user.id) {
      return NextResponse.json(
        { success: false, error: 'Authentication required' },
        { status: 401 }
      );
    }
    
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '20');
    const challengeId = searchParams.get('challengeId') || undefined;
    const offset = (page - 1) * limit;
    
    const where: any = {
      userId: session.user.id,
    };
    
    if (challengeId) {
      where.challengeId = challengeId;
    }
    
    // Get submissions
    const [submissions, total] = await Promise.all([
      database.prisma.submission.findMany({
        where,
        take: limit,
        skip: offset,
        orderBy: { createdAt: 'desc' },
        include: {
          challenge: {
            select: {
              id: true,
              title: true,
              slug: true,
              prizeAmount: true,
            },
          },
        },
      }),
      database.prisma.submission.count({ where }),
    ]);
    
    return NextResponse.json({
      success: true,
      data: {
        submissions,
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
    console.error('Get submissions error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch submissions' },
      { status: 500 }
    );
  }
}
import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-client';
import { database } from '@/lib/database';

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    const challengeId = params.id;
    
    if (!challengeId) {
      return NextResponse.json(
        { success: false, error: 'Challenge ID is required' },
        { status: 400 }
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
    
    // Check if challenge is published
    if (!challenge.isPublished && !session?.user.isAdmin) {
      return NextResponse.json(
        { success: false, error: 'Challenge not available' },
        { status: 403 }
      );
    }
    
    // Check if user has already submitted
    let userSubmission = null;
    if (session?.user.id) {
      userSubmission = await database.prisma.submission.findFirst({
        where: {
          userId: session.user.id,
          challengeId: challenge.id,
        },
        orderBy: { createdAt: 'desc' },
      });
    }
    
    // Increment view count
    await database.prisma.challenge.update({
      where: { id: challenge.id },
      data: { views: { increment: 1 } },
    });
    
    // Format response (hide test cases from non-admin users)
    const responseData: any = {
      ...challenge,
      submissions: undefined, // Don't include submissions in list view
    };
    
    if (!session?.user.isAdmin) {
      responseData.testCases = undefined;
      responseData.solutionTemplate = undefined;
    }
    
    return NextResponse.json({
      success: true,
      data: {
        challenge: responseData,
        userSubmission,
        canSubmit: challenge.isPublished && 
                   new Date() >= challenge.startDate && 
                   new Date() <= challenge.endDate,
      },
    });
    
  } catch (error: any) {
    console.error('Get challenge error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch challenge' },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    
    // Check admin access
    if (!session?.user.isAdmin) {
      return NextResponse.json(
        { success: false, error: 'Admin access required' },
        { status: 403 }
      );
    }
    
    const challengeId = params.id;
    const body = await request.json();
    
    // Get existing challenge
    const existingChallenge = await database.getChallengeById(challengeId);
    if (!existingChallenge) {
      return NextResponse.json(
        { success: false, error: 'Challenge not found' },
        { status: 404 }
      );
    }
    
    // Update challenge
    const updatedChallenge = await database.prisma.challenge.update({
      where: { id: challengeId },
      data: {
        ...body,
        testCases: body.testCases ? JSON.stringify(body.testCases) : undefined,
        updatedAt: new Date(),
      },
    });
    
    // Log audit
    await database.logAudit({
      action: 'CHALLENGE_UPDATE',
      userId: session.user.id,
      tableName: 'Challenge',
      recordId: challengeId,
      oldData: {
        title: existingChallenge.title,
        prizeAmount: existingChallenge.prizeAmount,
        isPublished: existingChallenge.isPublished,
      },
      newData: {
        title: updatedChallenge.title,
        prizeAmount: updatedChallenge.prizeAmount,
        isPublished: updatedChallenge.isPublished,
      },
      ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
      userAgent: request.headers.get('user-agent') || 'unknown',
    });
    
    return NextResponse.json({
      success: true,
      data: updatedChallenge,
      message: 'Challenge updated successfully',
    });
    
  } catch (error: any) {
    console.error('Update challenge error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to update challenge' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    
    // Check admin access
    if (!session?.user.isAdmin) {
      return NextResponse.json(
        { success: false, error: 'Admin access required' },
        { status: 403 }
      );
    }
    
    const challengeId = params.id;
    
    // Soft delete challenge
    const deletedChallenge = await database.prisma.challenge.update({
      where: { id: challengeId },
      data: {
        deletedAt: new Date(),
        isPublished: false,
        updatedAt: new Date(),
      },
    });
    
    // Log audit
    await database.logAudit({
      action: 'CHALLENGE_DELETE',
      userId: session.user.id,
      tableName: 'Challenge',
      recordId: challengeId,
      oldData: {
        title: deletedChallenge.title,
      },
      ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
      userAgent: request.headers.get('user-agent') || 'unknown',
    });
    
    return NextResponse.json({
      success: true,
      message: 'Challenge deleted successfully',
    });
    
  } catch (error: any) {
    console.error('Delete challenge error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to delete challenge' },
      { status: 500 }
    );
  }
}
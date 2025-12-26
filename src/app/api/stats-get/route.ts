import { NextRequest, NextResponse } from 'next/server';
import { database } from '@/lib/database';

export async function GET(request: NextRequest) {
  try {
    // Get platform statistics
    const stats = await database.getPlatformStats();
    
    // Get recent activity
    const recentSubmissions = await database.prisma.submission.findMany({
      take: 10,
      orderBy: { createdAt: 'desc' },
      where: { status: 'success' },
      include: {
        user: {
          select: {
            animalAlias: true,
            image: true,
          },
        },
        challenge: {
          select: {
            title: true,
            slug: true,
          },
        },
      },
    });
    
    // Get upcoming challenges
    const upcomingChallenges = await database.prisma.challenge.findMany({
      take: 5,
      where: {
        isPublished: true,
        startDate: { gt: new Date() },
        deletedAt: null,
      },
      orderBy: { startDate: 'asc' },
      select: {
        id: true,
        title: true,
        description: true,
        prizeAmount: true,
        startDate: true,
        slug: true,
        difficulty: true,
        _count: {
          select: { submissions: true },
        },
      },
    });
    
    // Get recent winners
    const recentWinners = await database.prisma.submission.findMany({
      take: 5,
      where: {
        score: { gte: 90 },
        status: 'success',
      },
      orderBy: { createdAt: 'desc' },
      distinct: ['challengeId'],
      include: {
        user: {
          select: {
            animalAlias: true,
            image: true,
          },
        },
        challenge: {
          select: {
            title: true,
            prizeAmount: true,
          },
        },
      },
    });
    
    // Format response
    const formattedStats = {
      ...stats,
      recentActivity: recentSubmissions.map(sub => ({
        id: sub.id,
        user: sub.user.animalAlias,
        userImage: sub.user.image,
        challenge: sub.challenge.title,
        score: sub.score,
        time: sub.executionTime,
        createdAt: sub.createdAt,
      })),
      upcomingChallenges: upcomingChallenges.map(challenge => ({
        ...challenge,
        daysUntilStart: Math.ceil(
          (new Date(challenge.startDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24)
        ),
      })),
      recentWinners: recentWinners.map(winner => ({
        user: winner.user.animalAlias,
        userImage: winner.user.image,
        challenge: winner.challenge.title,
        prize: winner.challenge.prizeAmount,
        score: winner.score,
        wonAt: winner.createdAt,
      })),
    };
    
    return NextResponse.json({
      success: true,
      data: formattedStats,
    });
    
  } catch (error: any) {
    console.error('Get stats error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch statistics' },
      { status: 500 }
    );
  }
}
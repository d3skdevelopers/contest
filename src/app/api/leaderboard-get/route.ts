import { NextRequest, NextResponse } from 'next/server';
import { database } from '@/lib/database';

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    
    // Parse query parameters
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '100');
    const timeframe = searchParams.get('timeframe') || 'all'; // all, monthly, weekly
    const offset = (page - 1) * limit;
    
    // Get leaderboard data
    const leaderboardData = await database.getLeaderboard({
      limit,
      offset,
    });
    
    // Format response
    const leaderboard = leaderboardData.leaderboard.map((entry: any, index: number) => ({
      rank: offset + index + 1,
      animalAlias: entry.animalAlias,
      image: entry.image,
      challengesParticipated: Number(entry.challengesParticipated),
      totalSubmissions: Number(entry.totalSubmissions),
      totalScore: parseFloat(entry.totalScore),
      bestScore: parseFloat(entry.bestScore),
      excellentSubmissions: Number(entry.excellentSubmissions),
      hiredAt: entry.hiredAt,
    }));
    
    // Get top performers for different timeframes
    const topPerformers = {
      allTime: leaderboard.slice(0, 10),
      monthly: leaderboard.slice(0, 5), // Simplified - in production, filter by date
      weekly: leaderboard.slice(0, 3), // Simplified - in production, filter by date
    };
    
    // Get user stats if authenticated
    let userRank = null;
    let userStats = null;
    
    // Note: In production, we would check session and calculate user-specific stats
    
    return NextResponse.json({
      success: true,
      data: {
        leaderboard,
        topPerformers,
        userRank,
        userStats,
        pagination: {
          page,
          limit,
          total: leaderboardData.total,
          totalPages: Math.ceil(leaderboardData.total / limit),
          hasNext: offset + limit < leaderboardData.total,
          hasPrev: page > 1,
        },
      },
    });
    
  } catch (error: any) {
    console.error('Get leaderboard error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch leaderboard' },
      { status: 500 }
    );
  }
}
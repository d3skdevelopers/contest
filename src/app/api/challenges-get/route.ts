import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-client';
import { database } from '@/lib/database';

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    const searchParams = request.nextUrl.searchParams;
    
    // Parse query parameters
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '20');
    const category = searchParams.get('category') || undefined;
    const difficulty = searchParams.get('difficulty') || undefined;
    const status = searchParams.get('status') || undefined;
    const search = searchParams.get('search') || undefined;
    
    const offset = (page - 1) * limit;
    
    // Build filter
    const where: any = {
      deletedAt: null,
    };
    
    if (category) where.category = category;
    if (difficulty) where.difficulty = difficulty;
    
    // Filter by status
    if (status === 'active') {
      where.isPublished = true;
      where.startDate = { lte: new Date() };
      where.endDate = { gte: new Date() };
    } else if (status === 'upcoming') {
      where.isPublished = true;
      where.startDate = { gt: new Date() };
    } else if (status === 'past') {
      where.isPublished = true;
      where.endDate = { lt: new Date() };
    } else if (status === 'draft' && session?.user.isAdmin) {
      where.isPublished = false;
    }
    
    // Search filter
    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
        { tags: { has: search } },
      ];
    }
    
    // Get challenges
    const [challenges, total] = await Promise.all([
      database.prisma.challenge.findMany({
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
      database.prisma.challenge.count({ where }),
    ]);
    
    // Format response
    const formattedChallenges = challenges.map(challenge => ({
      ...challenge,
      testCases: undefined, // Remove test cases from public response
      solutionTemplate: undefined,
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
    console.error('Get challenges error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch challenges' },
      { status: 500 }
    );
  }
}
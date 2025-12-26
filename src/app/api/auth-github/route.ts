import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-client';
import { prisma, database } from '@/lib/database';

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    
    if (session) {
      return NextResponse.json({
        success: true,
        data: {
          user: session.user,
          isAuthenticated: true,
        },
      });
    }

    return NextResponse.json({
      success: false,
      error: 'Not authenticated',
      data: {
        isAuthenticated: false,
      },
    });
  } catch (error: any) {
    console.error('Auth check error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const { action } = await request.json();
    
    if (action === 'logout') {
      // Invalidate session
      const response = NextResponse.json({
        success: true,
        message: 'Logged out successfully',
      });
      
      // Clear session cookie
      response.cookies.delete('next-auth.session-token');
      response.cookies.delete('__Secure-next-auth.session-token');
      
      return response;
    }
    
    return NextResponse.json(
      { success: false, error: 'Invalid action' },
      { status: 400 }
    );
  } catch (error: any) {
    console.error('Auth action error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}
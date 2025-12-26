import { NextRequest, NextResponse } from 'next/server';
import { authOptions } from '@/lib/auth-client';
import { getServerSession } from 'next-auth';
import { database } from '@/lib/database';

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    const searchParams = request.nextUrl.searchParams;
    const redirectTo = searchParams.get('redirect') || '/dashboard-page';
    
    if (!session) {
      return NextResponse.redirect(new URL('/auth/signin', request.url));
    }
    
    // Log successful authentication
    await database.logAudit({
      action: 'AUTH_CALLBACK',
      userId: session.user.id,
      ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
      userAgent: request.headers.get('user-agent') || 'unknown',
      newData: JSON.stringify({ redirectTo }),
    });
    
    return NextResponse.redirect(new URL(redirectTo, request.url));
  } catch (error: any) {
    console.error('Auth callback error:', error);
    return NextResponse.redirect(new URL('/auth/error', request.url));
  }
}
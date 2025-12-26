import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-client';
import { redirect } from 'next/navigation';
import { database } from '@/lib/database';
import DashboardHeader from '@/components/dashboard-header';
import StatsCards from '@/components/dashboard/stats-cards';
import RecentSubmissions from '@/components/dashboard/recent-submissions';
import ActiveChallenges from '@/components/dashboard/active-challenges';
import ProfileCompletion from '@/components/dashboard/profile-completion';
import QuickActions from '@/components/dashboard/quick-actions';

export default async function DashboardPage() {
  const session = await getServerSession(authOptions);
  
  if (!session) {
    redirect('/auth/signin');
  }
  
  // Fetch user data in parallel
  const [userData, submissionsData, challengesData, statsData] = await Promise.all([
    database.getUserById(session.user.id),
    database.getSubmissions({ userId: session.user.id, limit: 10 }),
    database.getChallenges({ publishedOnly: true, status: 'active', limit: 5 }),
    fetch(`${process.env.NEXT_PUBLIC_APP_URL}/api/stats-get`).then(res => res.json()),
  ]);
  
  const user = userData;
  const submissions = submissionsData.submissions;
  const challenges = challengesData.challenges;
  const platformStats = statsData.success ? statsData.data : null;
  
  // Calculate user stats
  const userStats = {
    totalSubmissions: submissions.length,
    successfulSubmissions: submissions.filter(s => s.status === 'success').length,
    totalScore: submissions.reduce((sum, s) => sum + (s.score || 0), 0),
    averageScore: submissions.length > 0 
      ? submissions.reduce((sum, s) => sum + (s.score || 0), 0) / submissions.length 
      : 0,
    bestScore: Math.max(...submissions.map(s => s.score || 0)),
    challengesParticipated: new Set(submissions.map(s => s.challengeId)).size,
    prizesWon: 0, // Would come from payments data
    totalPrizeMoney: 0, // Would come from payments data
  };
  
  return (
    <div className="space-y-8">
      <DashboardHeader 
        user={user} 
        animalAlias={session.user.animalAlias}
        isAdmin={session.user.isAdmin}
      />
      
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <StatsCards 
            userStats={userStats}
            platformStats={platformStats}
          />
          
          <RecentSubmissions submissions={submissions} />
          
          <ActiveChallenges 
            challenges={challenges}
            userSubmissions={submissions}
          />
        </div>
        
        <div className="space-y-6">
          <ProfileCompletion user={user} />
          
          <QuickActions 
            isAdmin={session.user.isAdmin}
            challengesCount={challenges.length}
          />
          
          {/* Platform Stats Card */}
          {platformStats && (
            <div className="bg-card rounded-lg border p-6">
              <h3 className="font-bold text-lg mb-4">Platform Overview</h3>
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">Total Developers</span>
                  <span className="font-medium">{platformStats.totalUsers.toLocaleString()}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">Total Prizes</span>
                  <span className="font-medium">${platformStats.totalPrizeMoney.toLocaleString()}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">Active Challenges</span>
                  <span className="font-medium">{platformStats.activeChallenges}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">Developers Hired</span>
                  <span className="font-medium">{platformStats.hiredUsers}</span>
                </div>
              </div>
            </div>
          )}
          
          {/* Quick Links */}
          <div className="bg-card rounded-lg border p-6">
            <h3 className="font-bold text-lg mb-4">Quick Links</h3>
            <div className="space-y-2">
              <a
                href="/challenges-list-page"
                className="flex items-center justify-between p-3 hover:bg-muted rounded-lg transition-colors"
              >
                <span>Browse Challenges</span>
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </a>
              <a
                href="/leaderboard-page"
                className="flex items-center justify-between p-3 hover:bg-muted rounded-lg transition-colors"
              >
                <span>View Leaderboard</span>
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </a>
              <a
                href={`/profile/${session.user.animalAlias}`}
                className="flex items-center justify-between p-3 hover:bg-muted rounded-lg transition-colors"
              >
                <span>Your Profile</span>
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </a>
              {session.user.isAdmin && (
                <a
                  href="/admin"
                  className="flex items-center justify-between p-3 hover:bg-muted rounded-lg transition-colors"
                >
                  <span>Admin Panel</span>
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </a>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
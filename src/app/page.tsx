import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-client';
import { database } from '@/lib/database';
import HeroSection from '@/components/hero-section';
import StatsGrid from '@/components/stats-grid';
import ChallengeList from '@/components/challenge-list';
import LeaderboardPreview from '@/components/leaderboard-preview';
import HowItWorks from '@/components/how-it-works';
import CTASection from '@/components/cta-section';

export default async function HomePage() {
  // Fetch data in parallel
  const [session, statsData, challengesData, leaderboardData] = await Promise.all([
    getServerSession(authOptions),
    fetch(`${process.env.NEXT_PUBLIC_APP_URL}/api/stats-get`).then(res => res.json()),
    fetch(`${process.env.NEXT_PUBLIC_APP_URL}/api/challenges-get?status=active&limit=6`).then(res => res.json()),
    fetch(`${process.env.NEXT_PUBLIC_APP_URL}/api/leaderboard-get?limit=10`).then(res => res.json()),
  ]);

  const stats = statsData.success ? statsData.data : {
    totalUsers: 0,
    activeUsers: 0,
    hiredUsers: 0,
    totalChallenges: 0,
    activeChallenges: 0,
    totalSubmissions: 0,
    successfulSubmissions: 0,
    totalPrizeMoney: 0,
    totalPayments: 0,
    averageRating: 0,
    recentActivity: [],
    upcomingChallenges: [],
    recentWinners: [],
  };

  const challenges = challengesData.success ? challengesData.data.challenges : [];
  const leaderboard = leaderboardData.success ? leaderboardData.data.leaderboard : [];

  return (
    <div className="space-y-16">
      <HeroSection 
        user={session?.user} 
        stats={stats}
      />
      
      <StatsGrid stats={stats} />
      
      <section>
        <div className="flex items-center justify-between mb-8">
          <div>
            <h2 className="text-3xl font-bold tracking-tight">Active Challenges</h2>
            <p className="text-muted-foreground mt-2">
              Compete in current challenges and win prizes
            </p>
          </div>
          <a
            href="/challenges-list-page"
            className="inline-flex items-center justify-center rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground hover:bg-primary/90 h-10 px-4 py-2"
          >
            View All Challenges
          </a>
        </div>
        <ChallengeList challenges={challenges} />
      </section>
      
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-12">
        <div>
          <h2 className="text-3xl font-bold tracking-tight mb-8">Top Performers</h2>
          <LeaderboardPreview leaderboard={leaderboard.slice(0, 5)} />
          <div className="mt-6">
            <a
              href="/leaderboard-page"
              className="inline-flex items-center text-primary hover:underline"
            >
              View Full Leaderboard
              <svg className="w-4 h-4 ml-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </a>
          </div>
        </div>
        
        <div>
          <h2 className="text-3xl font-bold tracking-tight mb-8">Recent Winners</h2>
          <div className="space-y-4">
            {stats.recentWinners && stats.recentWinners.length > 0 ? (
              stats.recentWinners.slice(0, 3).map((winner: any, index: number) => (
                <div
                  key={index}
                  className="flex items-center justify-between p-4 bg-card rounded-lg border"
                >
                  <div className="flex items-center space-x-4">
                    <div className="flex-shrink-0">
                      {winner.userImage ? (
                        <img
                          src={winner.userImage}
                          alt={winner.user}
                          className="w-10 h-10 rounded-full"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                          <span className="text-primary font-bold">
                            {winner.user.charAt(0)}
                          </span>
                        </div>
                      )}
                    </div>
                    <div>
                      <p className="font-medium">{winner.user}</p>
                      <p className="text-sm text-muted-foreground">
                        Won {winner.challenge}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-lg">${winner.prize.toLocaleString()}</p>
                    <p className="text-sm text-muted-foreground">
                      Score: {winner.score?.toFixed(1)}%
                    </p>
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                No winners yet. Be the first!
              </div>
            )}
          </div>
          
          <div className="mt-8">
            <h3 className="text-xl font-bold mb-4">Upcoming Challenges</h3>
            <div className="space-y-3">
              {stats.upcomingChallenges && stats.upcomingChallenges.length > 0 ? (
                stats.upcomingChallenges.slice(0, 3).map((challenge: any, index: number) => (
                  <div
                    key={index}
                    className="p-3 bg-muted/50 rounded-lg"
                  >
                    <div className="flex justify-between items-center">
                      <div>
                        <p className="font-medium">{challenge.title}</p>
                        <p className="text-sm text-muted-foreground">
                          Starts in {challenge.daysUntilStart} days
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold">${challenge.prizeAmount.toLocaleString()}</p>
                        <p className="text-xs text-muted-foreground">Prize</p>
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-muted-foreground">No upcoming challenges scheduled</p>
              )}
            </div>
          </div>
        </div>
      </section>
      
      <HowItWorks />
      
      <CTASection user={session?.user} />
    </div>
  );
}
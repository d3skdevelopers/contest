import { Suspense } from 'react';
import LeaderboardTable from '@/components/leaderboard/leaderboard-table';
import LeaderboardFilters from '@/components/leaderboard/leaderboard-filters';
import LeaderboardSkeleton from '@/components/leaderboard/leaderboard-skeleton';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Trophy, TrendingUp, Users, Award } from 'lucide-react';

async function LeaderboardContent({ searchParams }: { searchParams: { [key: string]: string | string[] | undefined } }) {
  // Build query params
  const params = new URLSearchParams();
  
  if (searchParams.page) params.set('page', searchParams.page as string);
  if (searchParams.timeframe) params.set('timeframe', searchParams.timeframe as string);
  if (searchParams.limit) params.set('limit', searchParams.limit as string);
  
  // Fetch leaderboard data
  const response = await fetch(
    `${process.env.NEXT_PUBLIC_APP_URL}/api/leaderboard-get?${params.toString()}`,
    { cache: 'no-store' }
  );
  
  const data = await response.json();
  
  if (!data.success) {
    return (
      <div className="text-center py-12">
        <h2 className="text-2xl font-bold mb-4">Failed to load leaderboard</h2>
        <p className="text-muted-foreground">{data.error}</p>
      </div>
    );
  }
  
  const { leaderboard, pagination, topPerformers } = data.data;
  
  return (
    <div className="space-y-8">
      <LeaderboardFilters searchParams={searchParams} />
      
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Top Performer
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center space-x-4">
              {leaderboard[0]?.image ? (
                <img
                  src={leaderboard[0].image}
                  alt={leaderboard[0].animalAlias}
                  className="w-12 h-12 rounded-full"
                />
              ) : (
                <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
                  <Trophy className="h-6 w-6 text-primary" />
                </div>
              )}
              <div>
                <p className="font-bold text-lg">{leaderboard[0]?.animalAlias || '--'}</p>
                <p className="text-sm text-muted-foreground">
                  Score: {leaderboard[0]?.totalScore.toFixed(1) || '0'}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Developers
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center space-x-4">
              <div className="w-12 h-12 rounded-full bg-blue-100 flex items-center justify-center">
                <Users className="h-6 w-6 text-blue-600" />
              </div>
              <div>
                <p className="font-bold text-lg">{pagination.total.toLocaleString()}</p>
                <p className="text-sm text-muted-foreground">Active developers</p>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Avg. Score
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center space-x-4">
              <div className="w-12 h-12 rounded-full bg-green-100 flex items-center justify-center">
                <TrendingUp className="h-6 w-6 text-green-600" />
              </div>
              <div>
                <p className="font-bold text-lg">
                  {leaderboard.length > 0
                    ? (leaderboard.reduce((sum: number, entry: any) => sum + entry.totalScore, 0) / leaderboard.length).toFixed(1)
                    : '0'}
                </p>
                <p className="text-sm text-muted-foreground">Average score</p>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Top 10%
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center space-x-4">
              <div className="w-12 h-12 rounded-full bg-purple-100 flex items-center justify-center">
                <Award className="h-6 w-6 text-purple-600" />
              </div>
              <div>
                <p className="font-bold text-lg">
                  {Math.ceil(pagination.total * 0.1).toLocaleString()}
                </p>
                <p className="text-sm text-muted-foreground">Elite developers</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
      
      <LeaderboardTable 
        leaderboard={leaderboard}
        pagination={pagination}
        searchParams={searchParams}
      />
      
      {/* Top Performers by Timeframe */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>All Time Top 5</CardTitle>
            <CardDescription>Best performers overall</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {topPerformers.allTime.slice(0, 5).map((entry: any, index: number) => (
                <div
                  key={entry.animalAlias}
                  className="flex items-center justify-between p-2 hover:bg-muted rounded"
                >
                  <div className="flex items-center space-x-3">
                    <div className="w-6 h-6 flex items-center justify-center">
                      <span className="text-sm font-bold">#{index + 1}</span>
                    </div>
                    <div>
                      <p className="font-medium">{entry.animalAlias}</p>
                    </div>
                  </div>
                  <span className="font-bold">{entry.totalScore.toFixed(1)}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader>
            <CardTitle>Monthly Top 5</CardTitle>
            <CardDescription>Best this month</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {topPerformers.monthly.slice(0, 5).map((entry: any, index: number) => (
                <div
                  key={entry.animalAlias}
                  className="flex items-center justify-between p-2 hover:bg-muted rounded"
                >
                  <div className="flex items-center space-x-3">
                    <div className="w-6 h-6 flex items-center justify-center">
                      <span className="text-sm font-bold">#{index + 1}</span>
                    </div>
                    <div>
                      <p className="font-medium">{entry.animalAlias}</p>
                    </div>
                  </div>
                  <span className="font-bold">{entry.totalScore.toFixed(1)}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader>
            <CardTitle>Weekly Top 5</CardTitle>
            <CardDescription>Best this week</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {topPerformers.weekly.slice(0, 5).map((entry: any, index: number) => (
                <div
                  key={entry.animalAlias}
                  className="flex items-center justify-between p-2 hover:bg-muted rounded"
                >
                  <div className="flex items-center space-x-3">
                    <div className="w-6 h-6 flex items-center justify-center">
                      <span className="text-sm font-bold">#{index + 1}</span>
                    </div>
                    <div>
                      <p className="font-medium">{entry.animalAlias}</p>
                    </div>
                  </div>
                  <span className="font-bold">{entry.totalScore.toFixed(1)}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
      
      {/* Stats Section */}
      <Card>
        <CardHeader>
          <CardTitle>Leaderboard Statistics</CardTitle>
          <CardDescription>Key metrics about our developer community</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            <div className="text-center">
              <div className="text-3xl font-bold text-primary">
                {leaderboard.length > 0 ? leaderboard[0].totalScore.toFixed(1) : '0'}
              </div>
              <div className="text-sm text-muted-foreground mt-1">Top Score</div>
            </div>
            <div className="text-center">
              <div className="text-3xl font-bold text-primary">
                {leaderboard.length > 0 
                  ? Math.round(leaderboard.reduce((sum: number, entry: any) => sum + entry.challengesParticipated, 0) / leaderboard.length)
                  : '0'}
              </div>
              <div className="text-sm text-muted-foreground mt-1">Avg Challenges</div>
            </div>
            <div className="text-center">
              <div className="text-3xl font-bold text-primary">
                {leaderboard.reduce((sum: number, entry: any) => sum + entry.excellentSubmissions, 0).toLocaleString()}
              </div>
              <div className="text-sm text-muted-foreground mt-1">Excellent Submissions</div>
            </div>
            <div className="text-center">
              <div className="text-3xl font-bold text-primary">
                {leaderboard.filter((entry: any) => entry.hiredAt).length}
              </div>
              <div className="text-sm text-muted-foreground mt-1">Developers Hired</div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default function LeaderboardPage({
  searchParams,
}: {
  searchParams: { [key: string]: string | string[] | undefined };
}) {
  return (
    <div className="space-y-8">
      <div className="text-center">
        <h1 className="text-4xl font-bold tracking-tight">Developer Leaderboard</h1>
        <p className="text-muted-foreground mt-2 max-w-2xl mx-auto">
          See where you stand among thousands of developers. Compete, improve your skills, and climb the ranks.
        </p>
      </div>
      
      <Suspense fallback={<LeaderboardSkeleton />}>
        <LeaderboardContent searchParams={searchParams} />
      </Suspense>
      
      {/* Call to Action */}
      <div className="bg-gradient-to-r from-primary/10 to-purple-100 rounded-2xl p-8 text-center">
        <h2 className="text-2xl font-bold mb-4">Ready to join the leaderboard?</h2>
        <p className="text-muted-foreground mb-6 max-w-2xl mx-auto">
          Start competing in challenges today and see your name rise through the ranks.
        </p>
        <a
          href="/challenges-list-page"
          className="inline-flex items-center justify-center rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground hover:bg-primary/90 h-11 px-8"
        >
          Browse Challenges
        </a>
      </div>
    </div>
  );
}
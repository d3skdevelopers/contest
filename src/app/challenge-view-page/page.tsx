import { notFound } from 'next/navigation';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-client';
import ChallengeHeader from '@/components/challenges/challenge-header';
import ChallengeDescription from '@/components/challenges/challenge-description';
import ChallengeSidebar from '@/components/challenges/challenge-sidebar';
import SubmissionForm from '@/components/challenges/submission-form';
import SubmissionsList from '@/components/challenges/submissions-list';
import ChallengeTabs from '@/components/challenges/challenge-tabs';

async function getChallengeData(slug: string) {
  const response = await fetch(
    `${process.env.NEXT_PUBLIC_APP_URL}/api/challenges-get?slug=${slug}`,
    { cache: 'no-store' }
  );
  
  const data = await response.json();
  
  if (!data.success || data.data.challenges.length === 0) {
    return null;
  }
  
  return data.data.challenges[0];
}

export default async function ChallengeViewPage({
  params,
  searchParams,
}: {
  params: { slug: string };
  searchParams: { [key: string]: string | string[] | undefined };
}) {
  const session = await getServerSession(authOptions);
  const challenge = await getChallengeData(params.slug);
  
  if (!challenge) {
    notFound();
  }
  
  const activeTab = searchParams.tab || 'description';
  
  // Fetch user submissions for this challenge
  let userSubmissions = [];
  if (session?.user.id) {
    const submissionsResponse = await fetch(
      `${process.env.NEXT_PUBLIC_APP_URL}/api/submission-create?challengeId=${challenge.id}`,
      {
        headers: {
          'Cookie': `next-auth.session-token=${session?.user?.id}`,
        },
        cache: 'no-store',
      }
    );
    
    if (submissionsResponse.ok) {
      const submissionsData = await submissionsResponse.json();
      if (submissionsData.success) {
        userSubmissions = submissionsData.data.submissions;
      }
    }
  }
  
  // Fetch top submissions
  const topSubmissionsResponse = await fetch(
    `${process.env.NEXT_PUBLIC_APP_URL}/api/challenge-single/${challenge.id}`,
    { cache: 'no-store' }
  );
  
  const topSubmissionsData = await topSubmissionsResponse.json();
  const topSubmissions = topSubmissionsData.success ? topSubmissionsData.data.challenge?.submissions || [] : [];
  
  // Check if challenge is active
  const now = new Date();
  const isActive = challenge.isPublished && 
                   now >= new Date(challenge.startDate) && 
                   now <= new Date(challenge.endDate);
  
  return (
    <div className="space-y-8">
      <ChallengeHeader challenge={challenge} isActive={isActive} />
      
      <ChallengeTabs 
        activeTab={activeTab as string}
        challengeId={challenge.id}
        userSubmissions={userSubmissions}
      />
      
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-8">
          {activeTab === 'description' && (
            <ChallengeDescription 
              challenge={challenge}
              isAdmin={session?.user.isAdmin || false}
            />
          )}
          
          {activeTab === 'submissions' && (
            <SubmissionsList 
              submissions={userSubmissions}
              challenge={challenge}
            />
          )}
          
          {activeTab === 'leaderboard' && (
            <div className="bg-card rounded-lg border p-6">
              <h3 className="text-xl font-bold mb-6">Top Submissions</h3>
              {topSubmissions.length > 0 ? (
                <div className="space-y-4">
                  {topSubmissions.slice(0, 10).map((submission: any, index: number) => (
                    <div
                      key={submission.id}
                      className="flex items-center justify-between p-4 bg-muted/30 rounded-lg"
                    >
                      <div className="flex items-center space-x-4">
                        <div className="flex-shrink-0 w-8 text-center">
                          <span className="font-bold text-lg">#{index + 1}</span>
                        </div>
                        <div>
                          <p className="font-medium">{submission.user.animalAlias}</p>
                          <p className="text-sm text-muted-foreground">
                            {new Date(submission.createdAt).toLocaleDateString()}
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-lg">{submission.score?.toFixed(1)}%</p>
                        <p className="text-sm text-muted-foreground">
                          {submission.executionTime}ms
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  No submissions yet. Be the first!
                </div>
              )}
            </div>
          )}
        </div>
        
        <div className="space-y-6">
          <ChallengeSidebar 
            challenge={challenge}
            isActive={isActive}
            userSubmissions={userSubmissions}
          />
          
          {isActive && session?.user.id && (
            <SubmissionForm 
              challenge={challenge}
              languages={challenge.languages}
              userSubmissions={userSubmissions}
            />
          )}
          
          {/* Challenge Stats */}
          <div className="bg-card rounded-lg border p-6">
            <h3 className="font-bold text-lg mb-4">Challenge Stats</h3>
            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Total Submissions</span>
                <span className="font-medium">{challenge._count?.submissions || 0}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Success Rate</span>
                <span className="font-medium">
                  {challenge._count?.submissions 
                    ? Math.round((challenge._count.submissions * 0.3) / challenge._count.submissions * 100) 
                    : 0}%
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Time Remaining</span>
                <span className="font-medium">
                  {Math.ceil((new Date(challenge.endDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24))} days
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Max Prize</span>
                <span className="font-medium">${challenge.prizeAmount.toLocaleString()}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
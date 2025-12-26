import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-client';
import ChallengeFilters from '@/components/challenges/challenge-filters';
import ChallengeCard from '@/components/challenges/challenge-card';
import Pagination from '@/components/ui/pagination';
import { Suspense } from 'react';
import ChallengeListSkeleton from '@/components/challenges/challenge-list-skeleton';

async function ChallengesList({ searchParams }: { searchParams: { [key: string]: string | string[] | undefined } }) {
  const session = await getServerSession(authOptions);
  
  // Build query params
  const params = new URLSearchParams();
  
  if (searchParams.page) params.set('page', searchParams.page as string);
  if (searchParams.category) params.set('category', searchParams.category as string);
  if (searchParams.difficulty) params.set('difficulty', searchParams.difficulty as string);
  if (searchParams.status) params.set('status', searchParams.status as string);
  if (searchParams.search) params.set('search', searchParams.search as string);
  
  // Fetch challenges
  const response = await fetch(
    `${process.env.NEXT_PUBLIC_APP_URL}/api/challenges-get?${params.toString()}`,
    {
      cache: 'no-store',
    }
  );
  
  const data = await response.json();
  
  if (!data.success) {
    return (
      <div className="text-center py-12">
        <h2 className="text-2xl font-bold mb-4">Failed to load challenges</h2>
        <p className="text-muted-foreground">{data.error}</p>
      </div>
    );
  }
  
  const { challenges, pagination } = data.data;
  
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {challenges.length === 0 ? (
          <div className="col-span-full text-center py-12">
            <h3 className="text-xl font-semibold mb-2">No challenges found</h3>
            <p className="text-muted-foreground">
              Try adjusting your filters or check back later for new challenges.
            </p>
          </div>
        ) : (
          challenges.map((challenge: any) => (
            <ChallengeCard
              key={challenge.id}
              challenge={challenge}
              user={session?.user}
            />
          ))
        )}
      </div>
      
      {pagination.totalPages > 1 && (
        <Pagination
          currentPage={pagination.page}
          totalPages={pagination.totalPages}
          baseUrl="/challenges-list-page"
          queryParams={searchParams}
        />
      )}
    </div>
  );
}

export default function ChallengesListPage({
  searchParams,
}: {
  searchParams: { [key: string]: string | string[] | undefined };
}) {
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-4xl font-bold tracking-tight">Challenges</h1>
        <p className="text-muted-foreground mt-2">
          Compete in coding challenges, showcase your skills, and win prizes
        </p>
      </div>
      
      <ChallengeFilters searchParams={searchParams} />
      
      <Suspense fallback={<ChallengeListSkeleton />}>
        <ChallengesList searchParams={searchParams} />
      </Suspense>
      
      {/* Stats Section */}
      <div className="bg-muted/50 rounded-lg p-6 mt-8">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
          <div className="text-center">
            <div className="text-3xl font-bold text-primary">$500K+</div>
            <div className="text-sm text-muted-foreground mt-1">Total Prizes</div>
          </div>
          <div className="text-center">
            <div className="text-3xl font-bold text-primary">1K+</div>
            <div className="text-sm text-muted-foreground mt-1">Developers</div>
          </div>
          <div className="text-center">
            <div className="text-3xl font-bold text-primary">50+</div>
            <div className="text-sm text-muted-foreground mt-1">Companies</div>
          </div>
          <div className="text-center">
            <div className="text-3xl font-bold text-primary">100+</div>
            <div className="text-sm text-muted-foreground mt-1">Challenges</div>
          </div>
        </div>
      </div>
      
      {/* Call to Action */}
      <div className="text-center py-8">
        <h2 className="text-2xl font-bold mb-4">Ready to showcase your skills?</h2>
        <p className="text-muted-foreground mb-6 max-w-2xl mx-auto">
          Join thousands of developers who have improved their skills, won prizes, and landed dream jobs through our platform.
        </p>
        <a
          href="/dashboard-page"
          className="inline-flex items-center justify-center rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground hover:bg-primary/90 h-11 px-8"
        >
          Get Started
        </a>
      </div>
    </div>
  );
}
'use client';

import { MarketTable } from './MarketTable';
import { MarketCard } from './MarketCard';
import { Skeleton } from '@/components/ui/skeleton';
import type { Market } from '@/hooks/useMarkets';

interface MarketListProps {
  markets: Market[];
  isLoading?: boolean;
}

export function MarketList({ markets, isLoading = false }: MarketListProps) {
  if (isLoading) {
    return (
      <>
        {/* Desktop: Table skeleton */}
        <div className="hidden md:block">
          <MarketTable markets={[]} isLoading />
        </div>

        {/* Mobile: Card skeletons */}
        <div className="md:hidden space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="rounded-lg border border-border p-4">
              <div className="flex items-start justify-between gap-3 mb-3">
                <Skeleton className="h-5 flex-1" />
                <Skeleton className="h-5 w-20" />
              </div>
              <div className="flex items-center gap-4">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-4 w-24" />
              </div>
            </div>
          ))}
        </div>
      </>
    );
  }

  if (markets.length === 0) {
    return (
      <div className="rounded-lg border border-border p-8 text-center">
        <p className="text-muted-foreground">
          No markets found. Try adjusting your filters.
        </p>
      </div>
    );
  }

  return (
    <>
      {/* Desktop: Table view */}
      <div className="hidden md:block">
        <MarketTable markets={markets} />
      </div>

      {/* Mobile: Card view */}
      <div className="md:hidden space-y-3">
        {markets.map((market) => (
          <MarketCard key={market.id} market={market} />
        ))}
      </div>
    </>
  );
}

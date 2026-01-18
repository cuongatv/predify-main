'use client';

import { useMarketDetail } from '@/hooks/useMarketDetail';
import { MarketDetailHeader } from '@/components/markets/MarketDetailHeader';
import { MarketSummaryCard } from '@/components/markets/MarketSummaryCard';
import { ContractCard } from '@/components/markets/ContractCard';
import { Skeleton } from '@/components/ui/skeleton';
import { notFound } from 'next/navigation';

interface Props {
  marketId: string;
}

export function MarketDetailContent({ marketId }: Props) {
  const { data: market, isLoading, error } = useMarketDetail(marketId);

  if (error?.statusCode === 404) {
    notFound();
  }

  if (isLoading) {
    return <MarketDetailSkeleton />;
  }

  if (!market) {
    return null;
  }

  return (
    <div>
      <MarketDetailHeader market={market} />

      <div className="max-w-[1280px] mx-auto px-4 md:px-8 py-6">
        {/* Tab Navigation (simplified - Overview only for now) */}
        <div className="border-b border-border mb-6">
          <button className="px-6 py-3 text-sm font-medium border-b-2 border-primary -mb-px">
            Overview
          </button>
        </div>

        {/* Market Summary */}
        <h2 className="text-2xl font-semibold mb-4">Market Summary</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
          <MarketSummaryCard
            title="Current Prices"
            description="Price per share for each outcome"
            contracts={market.contracts}
            dataKey="currentPrice"
            formatAsPercent
          />
          <MarketSummaryCard
            title="Volume"
            description="Total volume traded for each outcome"
            contracts={market.contracts}
            dataKey="volume"
          />
          <MarketSummaryCard
            title="Open Interest"
            description="Total open interest for each outcome"
            contracts={market.contracts}
            dataKey="liquidity"
          />
        </div>

        {/* Contracts Grid */}
        <h2 className="text-2xl font-semibold mb-4">Contracts</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {market.contracts.map((contract) => (
            <ContractCard key={contract.id} contract={contract} />
          ))}
        </div>
      </div>
    </div>
  );
}

function MarketDetailSkeleton() {
  return (
    <div>
      {/* Header skeleton */}
      <div className="bg-zinc-900 py-8">
        <div className="max-w-[1280px] mx-auto px-4 md:px-8">
          <Skeleton className="h-4 w-32 bg-zinc-700 mb-4" />
          <Skeleton className="h-8 w-96 bg-zinc-700 mb-4" />
          <div className="flex gap-4">
            <Skeleton className="h-20 w-36 bg-zinc-700" />
            <Skeleton className="h-20 w-36 bg-zinc-700" />
            <Skeleton className="h-20 w-36 bg-zinc-700" />
          </div>
        </div>
      </div>
      {/* Content skeleton */}
      <div className="max-w-[1280px] mx-auto px-4 md:px-8 py-6">
        <Skeleton className="h-8 w-48 mb-4" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Skeleton className="h-64" />
          <Skeleton className="h-64" />
          <Skeleton className="h-64" />
        </div>
      </div>
    </div>
  );
}

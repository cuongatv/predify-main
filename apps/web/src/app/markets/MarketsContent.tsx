'use client';

import { useState } from 'react';
import { useMarkets, useMarketStats } from '@/hooks/useMarkets';
import { useFilterStore } from '@/stores/filter-store';
import {
  StatsCard,
  MarketFilters,
  MarketList,
  Pagination,
} from '@/components/markets';

const ITEMS_PER_PAGE = 20;

export function MarketsContent() {
  const [page, setPage] = useState(1);
  const { status, search } = useFilterStore();

  const offset = (page - 1) * ITEMS_PER_PAGE;

  const {
    data: marketsData,
    isLoading: isMarketsLoading,
    error: marketsError,
  } = useMarkets({
    limit: ITEMS_PER_PAGE,
    offset,
    status,
    search: search || undefined,
  });

  const { data: statsData, isLoading: isStatsLoading } = useMarketStats();

  const totalPages = marketsData
    ? Math.ceil(marketsData.pagination.total / ITEMS_PER_PAGE)
    : 0;

  const handlePageChange = (newPage: number) => {
    setPage(newPage);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Dark Header Section */}
      <div className="bg-foreground text-background">
        <div className="mx-auto max-w-[1280px] px-4 md:px-8 py-5">
          <h1 className="text-2xl md:text-4xl font-bold mb-1">Markets</h1>
          <p className="text-muted-foreground text-sm md:text-base">
            Explore prediction markets across Polymarket, Kalshi, and Limitless
          </p>
        </div>
      </div>

      {/* Main Content */}
      <div className="mx-auto max-w-[1280px] px-4 md:px-8 py-6 lg:py-8">
        {/* Stats Cards */}
        <section className="mb-8 lg:mb-14">
          <h2 className="text-lg lg:text-2xl font-semibold text-foreground mb-4 lg:mb-6">
            Active Markets
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 lg:gap-6">
            <StatsCard
              title="Total Volume"
              value={statsData?.totalVolume ?? 0}
              platformData={{
                polymarket: statsData?.byPlatform.polymarket.volume ?? 0,
                kalshi: statsData?.byPlatform.kalshi.volume ?? 0,
              }}
              isLoading={isStatsLoading}
              formatAs="currency"
            />
            <StatsCard
              title="Total Markets"
              value={statsData?.totalMarkets ?? 0}
              platformData={{
                polymarket: statsData?.byPlatform.polymarket.markets ?? 0,
                kalshi: statsData?.byPlatform.kalshi.markets ?? 0,
              }}
              isLoading={isStatsLoading}
              formatAs="number"
            />
            <StatsCard
              title="Total Open Interest"
              value={statsData?.totalOpenInterest ?? 0}
              platformData={{
                polymarket: statsData?.byPlatform.polymarket.openInterest ?? 0,
                kalshi: statsData?.byPlatform.kalshi.openInterest ?? 0,
              }}
              isLoading={isStatsLoading}
              formatAs="currency"
            />
          </div>
        </section>

        {/* All Markets Section */}
        <section>
          <h2 className="text-lg lg:text-2xl font-semibold text-foreground mb-4 lg:mb-6">
            All Markets
          </h2>

          {/* Filters */}
          <MarketFilters className="mb-4 lg:mb-6" />

          {/* Markets List */}
          {marketsError ? (
            <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-6 text-center">
              <p className="text-destructive">
                Failed to load markets. Please try again later.
              </p>
            </div>
          ) : (
            <>
              <MarketList
                markets={marketsData?.data ?? []}
                isLoading={isMarketsLoading}
              />

              {/* Pagination */}
              {marketsData && totalPages > 1 && (
                <Pagination
                  currentPage={page}
                  totalPages={totalPages}
                  onPageChange={handlePageChange}
                  className="mt-6"
                />
              )}

              {/* Results count */}
              {marketsData && marketsData.pagination.total > 0 && (
                <p className="text-sm text-muted-foreground text-center mt-4">
                  Showing {offset + 1}-
                  {Math.min(offset + ITEMS_PER_PAGE, marketsData.pagination.total)}{' '}
                  of {marketsData.pagination.total.toLocaleString()} markets
                </p>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}

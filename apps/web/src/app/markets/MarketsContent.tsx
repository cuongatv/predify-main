'use client';

import { useState } from 'react';
import { useEventGroups } from '@/hooks/useEventGroups';
import { useFilterStore } from '@/stores/filter-store';
import { ErrorState } from '@/components/ui/ErrorState';
import {
  MarketFilters,
  Pagination,
} from '@/components/markets';
import { EventGroupList } from '@/components/markets/EventGroupList';

const ITEMS_PER_PAGE = 20;

export function MarketsContent() {
  const [page, setPage] = useState(1);
  const { platform, status, search, sortBy, sortOrder, category } = useFilterStore();

  const offset = (page - 1) * ITEMS_PER_PAGE;

  const {
    data: eventGroupsData,
    isLoading: isEventGroupsLoading,
    error: eventGroupsError,
    refetch: refetchEventGroups,
  } = useEventGroups({
    limit: ITEMS_PER_PAGE,
    offset,
    platform,
    status,
    search: search || undefined,
    sort: sortBy,
    order: sortOrder,
    category: category || undefined,
  });

  const totalPages = eventGroupsData
    ? Math.ceil(eventGroupsData.pagination.total / ITEMS_PER_PAGE)
    : 0;

  const handlePageChange = (newPage: number) => {
    setPage(newPage);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Dark Header Section */}
      <div className="bg-foreground text-background dark:bg-zinc-900 dark:border-b dark:border-zinc-700">
        <div className="mx-auto max-w-[1280px] px-4 md:px-6 lg:px-8 py-5 md:py-6">
          <h1 className="text-2xl md:text-3xl lg:text-4xl font-bold mb-1 md:mb-2">
            Markets
          </h1>
          <p className="text-muted-foreground text-sm md:text-base leading-relaxed">
            Unified prediction markets across Polymarket and Kalshi
          </p>
        </div>
      </div>

      {/* Main Content */}
      <div className="mx-auto max-w-[1280px] px-4 md:px-6 lg:px-8 py-5 md:py-6 lg:py-8">
        {/* All Markets Section */}
        <section>
          <h2 className="text-lg md:text-xl lg:text-2xl font-semibold text-foreground mb-4 md:mb-5 lg:mb-6">
            All Markets
          </h2>

          {/* Filters */}
          <MarketFilters className="mb-4 md:mb-5 lg:mb-6" />

          {/* Event Groups List with Error State */}
          {eventGroupsError ? (
            <ErrorState
              title="Failed to load markets"
              message="We couldn't load the markets data. Please check your connection and try again."
              onRetry={() => refetchEventGroups()}
              className="py-8 md:py-12"
            />
          ) : (
            <>
              <EventGroupList
                eventGroups={eventGroupsData?.data ?? []}
                isLoading={isEventGroupsLoading}
              />

              {/* Pagination */}
              {eventGroupsData && totalPages > 1 && (
                <Pagination
                  currentPage={page}
                  totalPages={totalPages}
                  onPageChange={handlePageChange}
                  className="mt-6 md:mt-8"
                />
              )}

              {/* Results count */}
              {eventGroupsData && eventGroupsData.pagination.total > 0 && (
                <p className="text-xs md:text-sm text-muted-foreground text-center mt-3 md:mt-4">
                  Showing {offset + 1}-
                  {Math.min(offset + ITEMS_PER_PAGE, eventGroupsData.pagination.total)}{' '}
                  of {eventGroupsData.pagination.total.toLocaleString()} markets
                </p>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}

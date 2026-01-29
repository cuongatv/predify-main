'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowUpDown, ChevronUp, ChevronDown, Plus, Minus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { formatVolume, formatDate } from '@/utils/format';
import { useFilterStore, type SortBy, type SortOrder } from '@/stores/filter-store';
import { cn } from '@/lib/utils';
import { OutcomeRatioBar } from './OutcomeRatioBar';
import type { EventGroupListItem } from '@/hooks/useEventGroups';

interface EventGroupTableProps {
  eventGroups: EventGroupListItem[];
  isLoading?: boolean;
}

const columns = [
  { key: 'expand', label: '', sortable: false, width: 'w-10 md:w-8', hidden: '' },
  { key: 'name', label: 'Market', sortable: true, width: 'flex-1 min-w-[180px]', hidden: '' },
  { key: 'platforms', label: 'Source', sortable: false, width: 'w-[120px] lg:w-[160px]', hidden: '' },
  { key: 'volume', label: 'Volume', sortable: true, width: 'w-[100px] lg:w-[110px]', hidden: '' },
  { key: 'openInterest', label: 'Open Interest', sortable: true, width: 'w-[120px]', hidden: 'hidden xl:flex' },
  { key: 'endDate', label: 'Ends', sortable: true, width: 'w-[90px] lg:w-[100px]', hidden: '' },
  { key: 'category', label: 'Tags', sortable: false, width: 'w-[100px] lg:w-[120px]', hidden: '' },
] as const;

function SortButton({
  column,
  currentSort,
  currentOrder,
  onSort,
}: {
  column: string;
  currentSort: SortBy;
  currentOrder: SortOrder;
  onSort: (sortBy: SortBy) => void;
}) {
  const isActive = currentSort === column;

  return (
    <Button
      variant="ghost"
      size="sm"
      className="h-auto p-0 font-medium hover:bg-transparent"
      onClick={() => onSort(column as SortBy)}
    >
      <span>{columns.find((c) => c.key === column)?.label}</span>
      {isActive ? (
        currentOrder === 'asc' ? (
          <ChevronUp className="ml-1 h-4 w-4" />
        ) : (
          <ChevronDown className="ml-1 h-4 w-4" />
        )
      ) : (
        <ArrowUpDown className="ml-1 h-4 w-4 opacity-50" />
      )}
    </Button>
  );
}

function PlatformBadges({ platforms }: { platforms: EventGroupListItem['platforms'] }) {
  const platformNames = platforms.map((p) => p.platform);
  const hasBothPlatforms =
    platformNames.includes('polymarket') && platformNames.includes('kalshi');

  if (hasBothPlatforms) {
    return (
      <Badge
        variant="secondary"
        className="bg-gradient-to-r from-violet-500/10 to-blue-500/10 text-violet-600 dark:text-violet-400 border-0 text-xs"
      >
        Cross-Platform
      </Badge>
    );
  }

  return (
    <div className="flex gap-1">
      {platforms.map((p) => (
        <Badge
          key={p.platform}
          variant="secondary"
          className={
            p.platform === 'polymarket'
              ? 'bg-violet-500/10 text-violet-600 dark:text-violet-400 border-0 text-xs'
              : 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-0 text-xs'
          }
        >
          {p.platform === 'polymarket' ? 'Polymarket' : 'Kalshi'}
        </Badge>
      ))}
    </div>
  );
}

export function EventGroupTable({
  eventGroups,
  isLoading = false,
}: EventGroupTableProps) {
  const { sortBy, sortOrder, setSortBy, setSortOrder } = useFilterStore();
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const handleSort = (column: SortBy) => {
    if (sortBy === column) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(column);
      setSortOrder('desc');
    }
  };

  const toggleExpand = (id: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setExpandedId(expandedId === id ? null : id);
  };

  if (isLoading) {
    return (
      <div className="rounded-lg border border-border overflow-hidden">
        <div className="bg-muted/50 px-4 py-3 border-b border-border">
          <div className="flex items-center gap-4">
            {columns.map((col) => (
              <Skeleton key={col.key} className={cn('h-4', col.width)} />
            ))}
          </div>
        </div>
        <div className="divide-y divide-border">
          {Array.from({ length: 10 }).map((_, i) => (
            <div key={i} className="px-4 py-3">
              <div className="flex items-center gap-4">
                <Skeleton className="h-5 w-5" />
                <Skeleton className="h-5 flex-1" />
                <Skeleton className="h-5 w-[100px]" />
                <Skeleton className="h-5 w-[120px]" />
                <Skeleton className="h-5 w-[100px]" />
                <Skeleton className="h-5 w-[120px]" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (eventGroups.length === 0) {
    return (
      <div className="rounded-lg border border-border p-8 text-center">
        <p className="text-muted-foreground">No markets found</p>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-border overflow-hidden overflow-x-auto">
      {/* Header */}
      <div className="bg-muted/50 px-4 py-3 border-b border-border hidden md:block">
        <div className="flex items-center gap-2 lg:gap-4 text-sm text-muted-foreground min-w-fit">
          {columns.map((col) => (
            <div key={col.key} className={cn(col.width, col.hidden)}>
              {col.sortable ? (
                <SortButton
                  column={col.key}
                  currentSort={sortBy}
                  currentOrder={sortOrder}
                  onSort={handleSort}
                />
              ) : col.label ? (
                <span className="font-medium">{col.label}</span>
              ) : null}
            </div>
          ))}
        </div>
      </div>

      {/* Body */}
      <div className="divide-y divide-border">
        {eventGroups.map((group) => {
          const isExpanded = expandedId === group.id;

          return (
            <div key={group.id}>
              <div className="flex items-center gap-2 lg:gap-4 px-3 md:px-4 py-3 md:py-3 hover:bg-muted/50 active:bg-muted/70 transition-colors min-w-fit">
                {/* Expand button */}
                <button
                  onClick={(e) => toggleExpand(group.id, e)}
                  className="w-10 h-10 md:w-8 md:h-8 flex items-center justify-center rounded hover:bg-muted active:bg-muted/80 transition-colors shrink-0"
                  aria-label={isExpanded ? 'Collapse' : 'Expand'}
                >
                  {isExpanded ? (
                    <Minus className="h-4 w-4 md:h-3.5 md:w-3.5 text-muted-foreground" />
                  ) : (
                    <Plus className="h-4 w-4 md:h-3.5 md:w-3.5 text-muted-foreground" />
                  )}
                </button>

                {/* Market name */}
                <Link
                  href={`/markets/${group.id}`}
                  className="flex-1 min-w-[180px] py-1"
                >
                  <p className="font-medium text-foreground line-clamp-2 text-sm md:text-sm hover:underline">
                    {group.name}
                  </p>
                </Link>

                {/* Platforms */}
                <div className="w-[120px] lg:w-[160px]">
                  <PlatformBadges platforms={group.platforms} />
                </div>

                {/* Volume */}
                <div className="w-[100px] lg:w-[110px]">
                  <span className="text-sm text-foreground">
                    {formatVolume(group.totalVolume)}
                  </span>
                </div>

                {/* Open Interest */}
                <div className="w-[110px] hidden xl:flex">
                  <span className="text-sm text-foreground">
                    {formatVolume(group.totalLiquidity)}
                  </span>
                </div>

                {/* End date */}
                <div className="w-[90px] lg:w-[100px]">
                  <span className="text-sm text-muted-foreground">
                    {group.endDate ? formatDate(group.endDate, 'short') : '-'}
                  </span>
                </div>

                {/* Category/Tags */}
                <div className="w-[100px] lg:w-[120px]">
                  {group.category && (
                    <Badge variant="outline" className="text-xs">
                      {group.category}
                    </Badge>
                  )}
                </div>
              </div>

              {/* Expanded markets list */}
              {isExpanded && (
                <div className="border-t border-border bg-muted/20">
                  {/* Markets rows */}
                  {group.markets && group.markets.length > 0 ? (
                    group.markets.map((market) => (
                      <div
                        key={market.id}
                        className="flex items-center gap-2 lg:gap-4 px-3 md:px-4 py-2 pl-14 md:pl-16 border-t border-border/50 min-w-fit hover:bg-muted/30 transition-colors"
                      >
                        <div className="flex-1 min-w-[180px]">
                          <span className="text-sm text-foreground/80">{market.name}</span>
                        </div>
                        <div className="w-[190px]">
                          {market.topOutcome ? (
                            <OutcomeRatioBar topOutcome={market.topOutcome} />
                          ) : (
                            <span className="text-xs text-muted-foreground">-</span>
                          )}
                        </div>
                        <div className="w-[120px] lg:w-[160px]">
                          <Badge
                            variant="secondary"
                            className={
                              market.platform === 'polymarket'
                                ? 'bg-violet-500/10 text-violet-600 dark:text-violet-400 border-0 text-xs'
                                : 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-0 text-xs'
                            }
                          >
                            {market.platform === 'polymarket' ? 'Polymarket' : 'Kalshi'}
                          </Badge>
                        </div>
                        <div className="w-[100px] lg:w-[110px]">
                          <span className="text-sm text-foreground/80">
                            {market.totalVolume ? formatVolume(market.totalVolume) : '-'}
                          </span>
                        </div>
                        <div className="w-[110px] hidden xl:flex">
                          <span className="text-sm text-foreground/80">
                            {market.totalLiquidity ? formatVolume(market.totalLiquidity) : '-'}
                          </span>
                        </div>
                        <div className="w-[90px] lg:w-[100px]" />
                        <div className="w-[100px] lg:w-[120px]" />
                      </div>
                    ))
                  ) : (
                    <div className="px-4 py-3 pl-14 md:pl-16 text-sm text-muted-foreground">
                      No markets in this group
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// Legacy export for backward compatibility
/** @deprecated Use EventGroupTable instead */
export const MarketGroupTable = EventGroupTable;

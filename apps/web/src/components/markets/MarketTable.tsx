'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowUpDown, ChevronUp, ChevronDown, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { PlatformBadge } from './PlatformLogo';
import { ContractsList } from './ContractsList';
import { formatVolume, formatDate } from '@/utils/format';
import { useFilterStore, type SortBy, type SortOrder } from '@/stores/filter-store';
import { cn } from '@/lib/utils';
import type { Market } from '@/hooks/useMarkets';

interface MarketTableProps {
  markets: Market[];
  isLoading?: boolean;
}

const columns = [
  { key: 'expand', label: '', sortable: false, width: 'w-10 md:w-8', hidden: '' },
  { key: 'name', label: 'Market', sortable: true, width: 'flex-1 min-w-[180px]', hidden: '' },
  { key: 'platform', label: 'Source', sortable: false, width: 'w-[100px] lg:w-[140px]', hidden: '' },
  { key: 'volume', label: 'Volume', sortable: true, width: 'w-[100px] lg:w-[110px]', hidden: '' },
  { key: 'openInterest', label: 'Open Interest', sortable: true, width: 'w-[110px]', hidden: 'hidden xl:flex' },
  { key: 'endDate', label: 'Ends', sortable: true, width: 'w-[90px] lg:w-[100px]', hidden: '' },
  { key: 'category', label: 'Tags', sortable: false, width: 'w-[100px] lg:w-[120px]', hidden: '' },
  { key: 'description', label: 'Description', sortable: false, width: 'w-[180px] 2xl:w-[250px]', hidden: 'hidden 2xl:flex' },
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

export function MarketTable({ markets, isLoading = false }: MarketTableProps) {
  const { sortBy, sortOrder, setSortBy, setSortOrder } = useFilterStore();
  const [expandedMarketId, setExpandedMarketId] = useState<string | null>(null);

  const handleSort = (column: SortBy) => {
    if (sortBy === column) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(column);
      setSortOrder('desc');
    }
  };

  const toggleExpand = (marketId: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setExpandedMarketId(expandedMarketId === marketId ? null : marketId);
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

  if (markets.length === 0) {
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
        {markets.map((market) => {
          const isExpanded = expandedMarketId === market.id;

          return (
            <div key={market.id}>
              <div className="flex items-center gap-2 lg:gap-4 px-3 md:px-4 py-3 md:py-3 hover:bg-muted/50 active:bg-muted/70 transition-colors min-w-fit">
                {/* Expand button - touch-friendly size (44x44px on mobile) */}
                <button
                  onClick={(e) => toggleExpand(market.id, e)}
                  className="w-10 h-10 md:w-8 md:h-8 flex items-center justify-center rounded hover:bg-muted active:bg-muted/80 transition-colors shrink-0"
                  aria-label={isExpanded ? 'Collapse' : 'Expand'}
                >
                  <ChevronRight
                    className={cn(
                      'h-5 w-5 md:h-4 md:w-4 transition-transform duration-200',
                      isExpanded && 'rotate-90'
                    )}
                  />
                </button>

                {/* Market name - clickable link with touch-friendly padding */}
                <Link
                  href={`/markets/${market.id}`}
                  className="flex-1 min-w-[180px] py-1"
                >
                  <p className="font-medium text-foreground line-clamp-2 text-sm md:text-sm hover:underline">
                    {market.name}
                  </p>
                </Link>

                {/* Platform */}
                <div className="w-[100px] lg:w-[140px]">
                  <PlatformBadge platform={market.platform} />
                </div>

                {/* Volume */}
                <div className="w-[100px] lg:w-[110px]">
                  <span className="text-sm text-foreground">
                    {formatVolume(market.totalVolume)}
                  </span>
                </div>

                {/* Open Interest - hidden on smaller screens */}
                <div className="w-[110px] hidden xl:flex">
                  <span className="text-sm text-foreground">
                    {formatVolume(market.totalLiquidity)}
                  </span>
                </div>

                {/* End date */}
                <div className="w-[90px] lg:w-[100px]">
                  <span className="text-sm text-muted-foreground">
                    {market.event?.endDate ? formatDate(market.event.endDate, 'short') : '-'}
                  </span>
                </div>

                {/* Category/Tags */}
                <div className="w-[100px] lg:w-[120px]">
                  {market.event?.category && (
                    <Badge variant="outline" className="text-xs">
                      {market.event.category}
                    </Badge>
                  )}
                </div>

                {/* Description - hidden on smaller screens */}
                <div className="w-[180px] 2xl:w-[250px] hidden 2xl:flex">
                  <p className="text-sm text-muted-foreground line-clamp-1">
                    {market.description || '-'}
                  </p>
                </div>
              </div>

              {/* Expanded contracts */}
              {isExpanded && <ContractsList marketId={market.id} />}
            </div>
          );
        })}
      </div>
    </div>
  );
}

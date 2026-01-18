'use client';

import Link from 'next/link';
import { ArrowUpDown, ChevronUp, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { PlatformBadge } from './PlatformLogo';
import { formatVolume, formatDate } from '@/utils/format';
import { useFilterStore, type SortBy, type SortOrder } from '@/stores/filter-store';
import { cn } from '@/lib/utils';
import type { Market } from '@/hooks/useMarkets';

interface MarketTableProps {
  markets: Market[];
  isLoading?: boolean;
}

const columns = [
  { key: 'name', label: 'Market', sortable: true, width: 'flex-1 min-w-[200px]' },
  { key: 'platform', label: 'Source', sortable: false, width: 'w-[100px]' },
  { key: 'volume', label: 'Volume', sortable: true, width: 'w-[120px]' },
  { key: 'endDate', label: 'Ends', sortable: true, width: 'w-[100px]' },
  { key: 'category', label: 'Tags', sortable: false, width: 'w-[120px]' },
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

  const handleSort = (column: SortBy) => {
    if (sortBy === column) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(column);
      setSortOrder('desc');
    }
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
    <div className="rounded-lg border border-border overflow-hidden">
      {/* Header */}
      <div className="bg-muted/50 px-4 py-3 border-b border-border hidden md:block">
        <div className="flex items-center gap-4 text-sm text-muted-foreground">
          {columns.map((col) => (
            <div key={col.key} className={col.width}>
              {col.sortable ? (
                <SortButton
                  column={col.key}
                  currentSort={sortBy}
                  currentOrder={sortOrder}
                  onSort={handleSort}
                />
              ) : (
                <span className="font-medium">{col.label}</span>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Body */}
      <div className="divide-y divide-border">
        {markets.map((market) => (
          <Link
            key={market.id}
            href={`/markets/${market.id}`}
            className="flex items-center gap-4 px-4 py-3 hover:bg-muted/50 transition-colors"
          >
            {/* Market name */}
            <div className="flex-1 min-w-[200px]">
              <p className="font-medium text-foreground line-clamp-2">
                {market.name}
              </p>
            </div>

            {/* Platform */}
            <div className="w-[100px] hidden md:block">
              <PlatformBadge platform={market.platform} />
            </div>

            {/* Volume */}
            <div className="w-[120px]">
              <span className="text-sm text-foreground">
                {formatVolume(market.totalVolume)}
              </span>
            </div>

            {/* End date */}
            <div className="w-[100px] hidden md:block">
              <span className="text-sm text-muted-foreground">
                {market.endDate ? formatDate(market.endDate, 'short') : '-'}
              </span>
            </div>

            {/* Category/Tags */}
            <div className="w-[120px] hidden md:block">
              {market.category && (
                <Badge variant="outline" className="text-xs">
                  {market.category}
                </Badge>
              )}
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}

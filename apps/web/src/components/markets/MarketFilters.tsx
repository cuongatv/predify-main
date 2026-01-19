'use client';

import { Search, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  useFilterStore,
  type Platform,
  type MarketStatus,
} from '@/stores/filter-store';
import { cn } from '@/lib/utils';

interface MarketFiltersProps {
  className?: string;
}

// Display labels for filter values
const platformLabels: Record<Platform, string> = {
  all: 'All Sources',
  polymarket: 'Polymarket',
  kalshi: 'Kalshi',
};

const statusLabels: Record<MarketStatus, string> = {
  all: 'All Status',
  active: 'Active',
  closed: 'Closed',
};

export function MarketFilters({ className }: MarketFiltersProps) {
  const {
    platform,
    status,
    search,
    setPlatform,
    setStatus,
    setSearch,
    resetFilters,
  } = useFilterStore();

  // Get active filter chips
  const activeFilters: { key: string; label: string; onRemove: () => void }[] =
    [];

  if (platform !== 'all') {
    activeFilters.push({
      key: 'platform',
      label: platformLabels[platform],
      onRemove: () => setPlatform('all'),
    });
  }

  if (status !== 'active') {
    activeFilters.push({
      key: 'status',
      label: statusLabels[status],
      onRemove: () => setStatus('active'),
    });
  }

  if (search) {
    activeFilters.push({
      key: 'search',
      label: `"${search.length > 20 ? search.slice(0, 20) + '...' : search}"`,
      onRemove: () => setSearch(''),
    });
  }

  return (
    <div className={cn('space-y-3', className)}>
      {/* Main filters row */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        {/* Search input - touch-friendly height (min 44px) */}
        <div className="relative flex-1 max-w-full lg:max-w-[600px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 md:h-5 md:w-5 text-muted-foreground" />
          <Input
            type="text"
            placeholder="Search markets..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10 h-11 md:h-12 text-base md:text-sm"
          />
        </div>

        {/* Filter dropdowns - touch-friendly sizing (min 44px height) */}
        <div className="flex items-center gap-2 md:gap-3 lg:gap-4">
          {/* Status filter */}
          <Select
            value={status}
            onValueChange={(value) => setStatus(value as MarketStatus)}
          >
            <SelectTrigger className="w-[120px] md:w-[140px] lg:w-[160px] h-11 md:h-12 text-base md:text-sm">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="active" className="h-11 md:h-10">
                Active
              </SelectItem>
              <SelectItem value="closed" className="h-11 md:h-10">
                Closed
              </SelectItem>
              <SelectItem value="all" className="h-11 md:h-10">
                All
              </SelectItem>
            </SelectContent>
          </Select>

          {/* Platform filter */}
          <Select
            value={platform}
            onValueChange={(value) => setPlatform(value as Platform)}
          >
            <SelectTrigger className="w-[130px] md:w-[150px] lg:w-[170px] h-11 md:h-12 text-base md:text-sm">
              <SelectValue placeholder="Source" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all" className="h-11 md:h-10">
                All Sources
              </SelectItem>
              <SelectItem value="polymarket" className="h-11 md:h-10">
                Polymarket
              </SelectItem>
              <SelectItem value="kalshi" className="h-11 md:h-10">
                Kalshi
              </SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Active filter chips */}
      {activeFilters.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted-foreground">Filters:</span>
          {activeFilters.map((filter) => (
            <Badge
              key={filter.key}
              variant="secondary"
              className="h-8 md:h-7 px-3 gap-1.5 text-sm md:text-xs font-medium cursor-pointer hover:bg-secondary/80 transition-colors"
              onClick={filter.onRemove}
            >
              {filter.label}
              <X className="h-3.5 w-3.5 md:h-3 md:w-3" />
            </Badge>
          ))}
          {activeFilters.length > 1 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={resetFilters}
              className="h-8 md:h-7 px-2 text-sm md:text-xs text-muted-foreground hover:text-foreground"
            >
              Clear all
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

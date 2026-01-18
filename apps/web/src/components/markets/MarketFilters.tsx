'use client';

import { Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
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

export function MarketFilters({ className }: MarketFiltersProps) {
  const { platform, status, search, setPlatform, setStatus, setSearch } =
    useFilterStore();

  return (
    <div className={cn('flex flex-col gap-3 md:flex-row md:items-center', className)}>
      {/* Search input */}
      <div className="relative flex-1 max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          type="text"
          placeholder="Search markets..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9 h-9"
        />
      </div>

      <div className="flex items-center gap-2">
        {/* Status filter */}
        <Select
          value={status}
          onValueChange={(value) => setStatus(value as MarketStatus)}
        >
          <SelectTrigger className="w-[130px] h-9">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="closed">Closed</SelectItem>
            <SelectItem value="all">All</SelectItem>
          </SelectContent>
        </Select>

        {/* Platform filter */}
        <Select
          value={platform}
          onValueChange={(value) => setPlatform(value as Platform)}
        >
          <SelectTrigger className="w-[140px] h-9">
            <SelectValue placeholder="Source" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Sources</SelectItem>
            <SelectItem value="polymarket">Polymarket</SelectItem>
            <SelectItem value="kalshi">Kalshi</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}

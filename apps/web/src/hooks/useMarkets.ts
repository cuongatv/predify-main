'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useFilterStore } from '@/stores/filter-store';

// Event context included in market response
export interface MarketEventContext {
  id: string;
  name: string;
  category: string | null;
  status: 'active' | 'closed' | 'resolved';
  endDate: string | null;
  slug: string | null;
  eventTicker: string | null;
}

// Market in list response (updated with event context)
export interface Market {
  id: string;
  externalId: string;
  platform: 'polymarket' | 'kalshi';
  name: string;
  description: string | null;
  question: string | null;
  status: 'active' | 'closed' | 'resolved';
  openTime: string | null;
  closeTime: string | null;
  totalVolume: string;
  totalLiquidity: string;
  contractCount: number;
  createdAt: string;
  updatedAt: string;
  // Event context (new)
  event: MarketEventContext;
  // Platform-specific identifiers
  ticker: string | null;
  marketType: string | null;
  conditionId: string | null;
  marketSlug: string | null;
}

export interface ListMarketsResponse {
  data: Market[];
  pagination: {
    total: number;
    limit: number;
    offset: number;
    hasMore: boolean;
  };
}

export interface UseMarketsOptions {
  limit?: number;
  offset?: number;
  search?: string;
  status?: 'active' | 'closed' | 'all';
  category?: string;
}

export function useMarkets(options: UseMarketsOptions = {}) {
  const { platform, sortBy, sortOrder } = useFilterStore();

  const { limit = 20, offset = 0, search, status, category } = options;

  // Build query params
  const params: Record<string, string> = {
    limit: limit.toString(),
    offset: offset.toString(),
    sort: sortBy,
    order: sortOrder,
  };

  if (platform !== 'all') {
    params.platform = platform;
  }

  if (search) {
    params.search = search;
  }

  if (status && status !== 'all') {
    params.status = status;
  }

  if (category) {
    params.category = category;
  }

  return useQuery({
    queryKey: ['markets', params],
    queryFn: () => api.get<ListMarketsResponse>('/markets', params),
    staleTime: 30 * 1000, // 30 seconds
  });
}

// Hook for stats - can be expanded when backend supports aggregation
export function useMarketStats() {
  return useQuery({
    queryKey: ['market-stats'],
    queryFn: async () => {
      // For now, fetch all markets and calculate stats client-side
      // In production, this should be a dedicated endpoint
      const response = await api.get<ListMarketsResponse>('/markets', {
        limit: '1000',
      });

      const stats = {
        totalVolume: 0,
        totalMarkets: response.pagination.total,
        totalOpenInterest: 0,
        byPlatform: {
          polymarket: { volume: 0, markets: 0, openInterest: 0 },
          kalshi: { volume: 0, markets: 0, openInterest: 0 },
        },
      };

      response.data.forEach((market) => {
        const volume = parseFloat(market.totalVolume) || 0;
        const liquidity = parseFloat(market.totalLiquidity) || 0;

        stats.totalVolume += volume;
        stats.totalOpenInterest += liquidity;

        const platformKey = market.platform as 'polymarket' | 'kalshi';
        stats.byPlatform[platformKey].volume += volume;
        stats.byPlatform[platformKey].markets += 1;
        stats.byPlatform[platformKey].openInterest += liquidity;
      });

      return stats;
    },
    staleTime: 60 * 1000, // 1 minute
  });
}

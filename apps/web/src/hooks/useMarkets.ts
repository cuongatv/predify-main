'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useFilterStore } from '@/stores/filter-store';

// Types based on the API response
export interface Market {
  id: string;
  externalId: string;
  platform: 'polymarket' | 'kalshi';
  name: string;
  description: string | null;
  category: string | null;
  status: 'active' | 'closed' | 'resolved';
  endDate: string | null;
  resolutionSource: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
  contractCount: number;
  totalVolume: string;
  totalLiquidity: string;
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
}

export function useMarkets(options: UseMarketsOptions = {}) {
  const { platform, sortBy, sortOrder } = useFilterStore();

  const { limit = 20, offset = 0, search, status } = options;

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

'use client';

import { useQuery } from '@tanstack/react-query';
import { api, ApiError } from '@/lib/api';
import type { SeriesInfo } from './useEvents';

// Platform breakdown in list
export interface PlatformBreakdown {
  platform: 'polymarket' | 'kalshi';
  eventCount: number;
  marketCount?: number;
}

// MarketGroup in list response
export interface MarketGroupListItem {
  id: string;
  name: string;
  description: string | null;
  category: string | null;
  slug: string | null;
  matchConfidence: string | null;
  isManualMatch: boolean | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
  eventCount: number;
  marketCount: number;
  totalVolume: string;
  totalLiquidity: string;
  endDate: string | null;
  platforms: PlatformBreakdown[];
}

// Event within MarketGroup detail
export interface MarketGroupEvent {
  id: string;
  externalId: string;
  platform: 'polymarket' | 'kalshi';
  name: string;
  description: string | null;
  category: string | null;
  status: 'active' | 'closed' | 'resolved';
  endDate: string | null;
  slug: string | null;
  eventTicker: string | null;
  series: SeriesInfo | null;
  markets: Array<{
    id: string;
    externalId: string;
    name: string;
    question: string | null;
    status: 'active' | 'closed' | 'resolved';
    totalVolume: string | null;
    totalLiquidity: string | null;
    contracts: Array<{
      id: string;
      externalId: string;
      name: string;
      outcome: string | null;
      currentPrice: string | null;
      bidPrice: string | null;
      askPrice: string | null;
      isWinner: boolean | null;
    }>;
  }>;
}

// Outcome comparison for cross-platform view
export interface OutcomeComparison {
  outcome: string;
  contracts: Array<{
    platform: string;
    contractId: string;
    currentPrice: string | null;
    bidPrice: string | null;
    askPrice: string | null;
  }>;
}

// Full MarketGroup detail
export interface MarketGroupDetail {
  id: string;
  name: string;
  description: string | null;
  category: string | null;
  slug: string | null;
  matchConfidence: string | null;
  isManualMatch: boolean | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
  // Aggregated stats
  eventCount: number;
  marketCount: number;
  contractCount: number;
  totalVolume: string;
  totalLiquidity: string;
  platforms: PlatformBreakdown[];
  outcomeComparison: OutcomeComparison[];
  events: MarketGroupEvent[];
}

// List response
export interface ListMarketGroupsResponse {
  data: MarketGroupListItem[];
  pagination: {
    total: number;
    limit: number;
    offset: number;
    hasMore: boolean;
  };
}

export interface UseMarketGroupsOptions {
  limit?: number;
  offset?: number;
  category?: string;
  platform?: 'all' | 'polymarket' | 'kalshi';
  status?: 'all' | 'active' | 'closed';
  search?: string;
  sort?: string;
  order?: 'asc' | 'desc';
}

/**
 * Hook to fetch paginated list of market groups
 */
export function useMarketGroups(options: UseMarketGroupsOptions = {}) {
  const {
    limit = 20,
    offset = 0,
    category,
    platform,
    status,
    search,
    sort = 'createdAt',
    order = 'desc',
  } = options;

  const params: Record<string, string> = {
    limit: limit.toString(),
    offset: offset.toString(),
    sort,
    order,
  };

  if (category) {
    params.category = category;
  }

  if (platform && platform !== 'all') {
    params.platform = platform;
  }

  if (status && status !== 'all') {
    params.status = status;
  }

  if (search) {
    params.search = search;
  }

  return useQuery({
    queryKey: ['market-groups', params],
    queryFn: () => api.get<ListMarketGroupsResponse>('/market-groups', params),
    staleTime: 30 * 1000,
  });
}

/**
 * Hook to fetch single market group with full details
 */
export function useMarketGroup(id: string | undefined) {
  return useQuery<MarketGroupDetail, ApiError>({
    queryKey: ['market-group', id],
    queryFn: () => api.get<MarketGroupDetail>(`/market-groups/${id}`),
    enabled: !!id,
    staleTime: 30 * 1000,
  });
}

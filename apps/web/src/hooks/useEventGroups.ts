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

// Market in list item (lightweight for expanded view)
export interface EventGroupListItemMarket {
  id: string;
  name: string;
  platform: 'polymarket' | 'kalshi';
  totalVolume: string | null;
  volume24h: string | null;
  volume1w: string | null;
  volume1m: string | null;
  totalLiquidity: string | null;
  icon: string | null;
  topOutcome: TopOutcome | null;
}

// Top outcome prices for ratio bar display
export interface TopOutcome {
  yesPrice: number;
  noPrice: number;
}

// EventGroup in list response
export interface EventGroupListItem {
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
  volume24h: string;
  volume1w: string;
  volume1m: string;
  totalLiquidity: string;
  endDate: string | null;
  icon: string | null;
  platforms: PlatformBreakdown[];
  markets: EventGroupListItemMarket[];
}

// Market within EventGroup detail (outcomes stored directly on market)
export interface EventGroupMarket {
  id: string;
  externalId: string;
  name: string;
  question: string | null;
  status: 'active' | 'closed' | 'resolved';
  totalVolume: string | null;
  totalLiquidity: string | null;
  // Polymarket outcome data
  outcomes: string[] | null;
  outcomePrices: number[] | null;
  clobTokenIds: string[] | null;
  // Kalshi outcome data
  yesBid: string | null;
  yesAsk: string | null;
  noBid: string | null;
  noAsk: string | null;
  yesSubTitle: string | null;
  noSubTitle: string | null;
  // Common
  lastPrice: string | null;
  bestBid: string | null;
  bestAsk: string | null;
}

// Event within EventGroup detail
export interface EventGroupEvent {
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
  markets: EventGroupMarket[];
}

// Outcome comparison for cross-platform view
export interface OutcomeComparison {
  outcome: string;
  prices: Array<{
    platform: string;
    marketId: string;
    price: number | null;
    bidPrice?: number | null;
    askPrice?: number | null;
  }>;
}

// Full EventGroup detail
export interface EventGroupDetail {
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
  totalVolume: string;
  totalLiquidity: string;
  platforms: PlatformBreakdown[];
  outcomeComparison: OutcomeComparison[];
  events: EventGroupEvent[];
}

// List response
export interface ListEventGroupsResponse {
  data: EventGroupListItem[];
  pagination: {
    total: number;
    limit: number;
    offset: number;
    hasMore: boolean;
  };
}

export interface UseEventGroupsOptions {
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
 * Hook to fetch paginated list of event groups
 */
export function useEventGroups(options: UseEventGroupsOptions = {}) {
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
    queryKey: ['event-groups', params],
    queryFn: () => api.get<ListEventGroupsResponse>('/event-groups', params),
    staleTime: 30 * 1000,
  });
}

/**
 * Hook to fetch single event group with full details
 */
export function useEventGroup(id: string | undefined) {
  return useQuery<EventGroupDetail, ApiError>({
    queryKey: ['event-group', id],
    queryFn: () => api.get<EventGroupDetail>(`/event-groups/${id}`),
    enabled: !!id,
    staleTime: 30 * 1000,
  });
}

// Legacy exports for backward compatibility
/** @deprecated Use EventGroupListItem instead */
export type MarketGroupListItem = EventGroupListItem;
/** @deprecated Use EventGroupEvent instead */
export type MarketGroupEvent = EventGroupEvent;
/** @deprecated Use EventGroupDetail instead */
export type MarketGroupDetail = EventGroupDetail;
/** @deprecated Use ListEventGroupsResponse instead */
export type ListMarketGroupsResponse = ListEventGroupsResponse;
/** @deprecated Use UseEventGroupsOptions instead */
export type UseMarketGroupsOptions = UseEventGroupsOptions;
/** @deprecated Use useEventGroups instead */
export const useMarketGroups = useEventGroups;
/** @deprecated Use useEventGroup instead */
export const useMarketGroup = useEventGroup;

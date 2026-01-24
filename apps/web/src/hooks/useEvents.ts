'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useFilterStore } from '@/stores/filter-store';

// Contract type for nested data
export interface Contract {
  id: string;
  externalId: string;
  platform: 'polymarket' | 'kalshi';
  name: string;
  outcome: string | null;
  currentPrice: string | null;
  bidPrice: string | null;
  askPrice: string | null;
  volume: string | null;
  liquidity: string | null;
  tokenId: string | null;
  clobTokenId: string | null;
  isWinner: boolean | null;
  metadata?: Record<string, unknown> | null;
}

// Market type for nested data
export interface Market {
  id: string;
  externalId: string;
  platform: 'polymarket' | 'kalshi';
  name: string;
  question: string | null;
  status: 'active' | 'closed' | 'resolved';
  openTime: string | null;
  closeTime: string | null;
  totalVolume: string | null;
  totalLiquidity: string | null;
  ticker: string | null;
  conditionId: string | null;
  contracts: Contract[];
}

// Series info for Kalshi events
export interface SeriesInfo {
  id: string;
  ticker: string;
  name: string;
  category?: string | null;
}

// MarketGroup info for cross-platform events
export interface MarketGroupInfo {
  id: string;
  name: string;
  slug: string | null;
  category?: string | null;
}

// Event in list response
export interface EventListItem {
  id: string;
  externalId: string;
  platform: 'polymarket' | 'kalshi';
  name: string;
  description: string | null;
  category: string | null;
  status: 'active' | 'closed' | 'resolved';
  startDate: string | null;
  endDate: string | null;
  slug: string | null;
  eventTicker: string | null;
  seriesTicker: string | null;
  mutuallyExclusive: boolean | null;
  marketGroupId: string | null;
  seriesId: string | null;
  marketCount: number;
  totalVolume: string;
  totalLiquidity: string;
  createdAt: string;
  updatedAt: string;
}

// Full event detail
export interface EventDetail extends Omit<EventListItem, 'marketCount'> {
  metadata: Record<string, unknown> | null;
  marketCount: number;
  contractCount: number;
  series: SeriesInfo | null;
  marketGroup: MarketGroupInfo | null;
  markets: Market[];
}

// List response
export interface ListEventsResponse {
  data: EventListItem[];
  pagination: {
    total: number;
    limit: number;
    offset: number;
    hasMore: boolean;
  };
}

export interface UseEventsOptions {
  limit?: number;
  offset?: number;
  platform?: 'polymarket' | 'kalshi';
  category?: string;
  status?: 'active' | 'closed' | 'resolved';
  hasMarketGroup?: boolean;
}

/**
 * Hook to fetch paginated list of events
 */
export function useEvents(options: UseEventsOptions = {}) {
  const { platform: storePlatform, sortBy, sortOrder } = useFilterStore();

  const {
    limit = 20,
    offset = 0,
    platform,
    category,
    status,
    hasMarketGroup,
  } = options;

  // Build query params
  const params: Record<string, string> = {
    limit: limit.toString(),
    offset: offset.toString(),
    sort: sortBy === 'volume' ? 'createdAt' : sortBy, // Events don't have volume sort yet
    order: sortOrder,
  };

  // Use option platform or store platform
  const effectivePlatform = platform || (storePlatform !== 'all' ? storePlatform : undefined);
  if (effectivePlatform) {
    params.platform = effectivePlatform;
  }

  if (category) {
    params.category = category;
  }

  if (status) {
    params.status = status;
  }

  if (hasMarketGroup !== undefined) {
    params.hasMarketGroup = hasMarketGroup.toString();
  }

  return useQuery({
    queryKey: ['events', params],
    queryFn: () => api.get<ListEventsResponse>('/events', params),
    staleTime: 30 * 1000, // 30 seconds
  });
}

/**
 * Hook to fetch single event with full details
 */
export function useEvent(id: string | undefined) {
  return useQuery({
    queryKey: ['event', id],
    queryFn: () => api.get<EventDetail>(`/events/${id}`),
    enabled: !!id,
    staleTime: 30 * 1000,
  });
}

/**
 * Hook to fetch event by platform and external ID
 */
export function useEventByExternalId(
  platform: 'polymarket' | 'kalshi' | undefined,
  externalId: string | undefined
) {
  return useQuery({
    queryKey: ['event-external', platform, externalId],
    queryFn: () =>
      api.get<EventDetail>(`/events/platform/${platform}/external/${externalId}`),
    enabled: !!platform && !!externalId,
    staleTime: 30 * 1000,
  });
}

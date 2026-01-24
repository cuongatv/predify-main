'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';

// Series in list response
export interface SeriesListItem {
  id: string;
  ticker: string;
  name: string;
  description: string | null;
  category: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
  eventCount: number;
}

// Event within Series detail
export interface SeriesEvent {
  id: string;
  externalId: string;
  name: string;
  status: 'active' | 'closed' | 'resolved';
  endDate: string | null;
  eventTicker: string | null;
  marketCount: number;
}

// Contract in series detail
export interface SeriesContract {
  id: string;
  externalId: string;
  name: string;
  outcome: string | null;
  currentPrice: string | null;
  bidPrice: string | null;
  askPrice: string | null;
  isWinner: boolean | null;
}

// Market in series detail
export interface SeriesMarket {
  id: string;
  externalId: string;
  name: string;
  question: string | null;
  status: 'active' | 'closed' | 'resolved';
  ticker: string | null;
  totalVolume: string | null;
  totalLiquidity: string | null;
  contracts: SeriesContract[];
}

// Event with markets in full detail
export interface SeriesEventWithMarkets {
  id: string;
  externalId: string;
  name: string;
  description: string | null;
  category: string | null;
  status: 'active' | 'closed' | 'resolved';
  endDate: string | null;
  eventTicker: string | null;
  mutuallyExclusive: boolean | null;
  markets: SeriesMarket[];
}

// Full Series detail (by ticker)
export interface SeriesDetail {
  id: string;
  ticker: string;
  name: string;
  description: string | null;
  category: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
  // Aggregated stats
  eventCount: number;
  marketCount: number;
  contractCount: number;
  totalVolume: string;
  totalLiquidity: string;
  events: SeriesEventWithMarkets[];
}

// Series detail by ID (simpler)
export interface SeriesDetailById {
  id: string;
  ticker: string;
  name: string;
  description: string | null;
  category: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
  eventCount: number;
  marketCount: number;
  contractCount: number;
  totalVolume: string;
  totalLiquidity: string;
  events: SeriesEvent[];
}

// List response
export interface ListSeriesResponse {
  data: SeriesListItem[];
  pagination: {
    total: number;
    limit: number;
    offset: number;
    hasMore: boolean;
  };
}

export interface UseSeriesOptions {
  limit?: number;
  offset?: number;
  category?: string;
}

/**
 * Hook to fetch paginated list of Kalshi series
 */
export function useSeries(options: UseSeriesOptions = {}) {
  const { limit = 20, offset = 0, category } = options;

  const params: Record<string, string> = {
    limit: limit.toString(),
    offset: offset.toString(),
    sort: 'createdAt',
    order: 'desc',
  };

  if (category) {
    params.category = category;
  }

  return useQuery({
    queryKey: ['series', params],
    queryFn: () => api.get<ListSeriesResponse>('/series', params),
    staleTime: 30 * 1000,
  });
}

/**
 * Hook to fetch single series by ID
 */
export function useSeriesById(id: string | undefined) {
  return useQuery({
    queryKey: ['series-id', id],
    queryFn: () => api.get<SeriesDetailById>(`/series/${id}`),
    enabled: !!id,
    staleTime: 30 * 1000,
  });
}

/**
 * Hook to fetch single series by ticker with full event/market/contract details
 */
export function useSeriesByTicker(ticker: string | undefined) {
  return useQuery({
    queryKey: ['series-ticker', ticker],
    queryFn: () => api.get<SeriesDetail>(`/series/ticker/${ticker}`),
    enabled: !!ticker,
    staleTime: 30 * 1000,
  });
}

'use client';

import { useQuery } from '@tanstack/react-query';
import { api, ApiError } from '@/lib/api';
import type { Contract } from './useContracts';

// Event context included in market detail response
export interface MarketDetailEventContext {
  id: string;
  name: string;
  description: string | null;
  category: string | null;
  status: 'active' | 'closed' | 'resolved';
  endDate: string | null;
  slug: string | null;
  eventTicker: string | null;
  seriesTicker: string | null;
  mutuallyExclusive: boolean | null;
}

export interface MarketDetail {
  id: string;
  externalId: string;
  platform: 'polymarket' | 'kalshi';
  name: string;
  description: string | null;
  question: string | null;
  status: 'active' | 'closed' | 'resolved';
  openTime: string | null;
  closeTime: string | null;
  expirationTime: string | null;
  resolutionSource: string | null;
  resolvedAt: string | null;
  result: string | null;
  // Platform-specific identifiers
  conditionId: string | null;
  marketSlug: string | null;
  ticker: string | null;
  marketType: string | null;
  // Aggregated stats
  totalVolume: string;
  totalLiquidity: string;
  tags: string[] | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
  // Related data
  event: MarketDetailEventContext;
  contracts: Contract[];
}

export function useMarketDetail(id: string) {
  return useQuery<MarketDetail, ApiError>({
    queryKey: ['market-detail', id],
    queryFn: () => api.get<MarketDetail>(`/markets/${id}`),
    enabled: !!id,
    staleTime: 30 * 1000,
  });
}

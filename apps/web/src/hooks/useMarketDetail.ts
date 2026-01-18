'use client';

import { useQuery } from '@tanstack/react-query';
import { api, ApiError } from '@/lib/api';
import type { Contract } from './useContracts';

export interface MarketDetail {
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
  contracts: Contract[];
  totalVolume: string;
  totalLiquidity: string;
}

export function useMarketDetail(id: string) {
  return useQuery<MarketDetail, ApiError>({
    queryKey: ['market-detail', id],
    queryFn: () => api.get<MarketDetail>(`/markets/${id}`),
    enabled: !!id,
    staleTime: 30 * 1000,
  });
}

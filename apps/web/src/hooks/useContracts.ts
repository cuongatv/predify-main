'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';

export interface Contract {
  id: string;
  externalId: string;
  platform: 'polymarket' | 'kalshi';
  name: string;
  outcome: string | null;
  currentPrice: string;
  // Kalshi-specific bid/ask prices
  bidPrice: string | null;
  askPrice: string | null;
  volume: string;
  liquidity: string;
  // Polymarket-specific token IDs
  tokenId: string | null;
  clobTokenId: string | null;
  // Resolution
  isWinner: boolean | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
}

interface ContractsResponse {
  marketId: string;
  marketName: string;
  platform: 'polymarket' | 'kalshi';
  contracts: Contract[];
}

export function useContracts(marketId: string | null) {
  return useQuery({
    queryKey: ['contracts', marketId],
    queryFn: () => api.get<ContractsResponse>(`/markets/${marketId}/contracts`),
    enabled: !!marketId,
    staleTime: 30 * 1000,
  });
}

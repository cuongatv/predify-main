'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';

export interface Contract {
  id: string;
  name: string;
  currentPrice: string;
  volume: string;
  liquidity: string;
  outcome: string | null;
}

interface ContractsResponse {
  marketId: string;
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

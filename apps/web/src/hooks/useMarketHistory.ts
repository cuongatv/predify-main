'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';

interface PriceDataPoint {
  timestamp: string;
  price: string | null;
  volume: string | null;
}

interface MarketHistoryResponse {
  marketId: string;
  contractId: string | null;
  interval: '1h' | '1d' | '1w';
  data: PriceDataPoint[];
}

export function useMarketHistory(
  marketId: string,
  options?: { contractId?: string; interval?: '1h' | '1d' | '1w' }
) {
  const { contractId, interval = '1d' } = options || {};

  return useQuery({
    queryKey: ['market-history', marketId, contractId, interval],
    queryFn: () => {
      const params: Record<string, string> = { interval };
      if (contractId) params.contractId = contractId;
      return api.get<MarketHistoryResponse>(
        `/markets/${marketId}/history`,
        params
      );
    },
    enabled: !!marketId,
    staleTime: 60 * 1000,
  });
}

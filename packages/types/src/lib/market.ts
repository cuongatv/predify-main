// Platform types
export type Platform = 'polymarket' | 'kalshi';
export type MarketStatus = 'active' | 'closed' | 'resolved';

// Market interfaces
export interface Market {
  id: string;
  externalId: string;
  platform: Platform;
  name: string;
  description: string | null;
  category: string | null;
  status: MarketStatus;
  endDate: string | null;
  resolutionSource: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
}

export interface Contract {
  id: string;
  marketId: string;
  externalId: string;
  name: string;
  outcome: string | null;
  currentPrice: string;
  volume: string;
  liquidity: string;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
}

export interface PriceHistory {
  id: string;
  contractId: string;
  price: string;
  volume: string | null;
  timestamp: string;
  createdAt: string;
}

export interface MarketEvent {
  id: string;
  marketId: string;
  type: string;
  data: Record<string, unknown> | null;
  timestamp: string;
  createdAt: string;
}

// Market with relations
export interface MarketWithContracts extends Market {
  contracts: Contract[];
}

// Response types
export interface MarketListItem {
  id: string;
  name: string;
  platform: Platform;
  category: string | null;
  status: MarketStatus;
  endDate: string | null;
  contractCount: number;
  totalVolume: string;
  topContract: {
    name: string;
    currentPrice: string;
  } | null;
}

export interface MarketDetail extends Market {
  contracts: Contract[];
  totalVolume: string;
  totalLiquidity: string;
}

export interface PricePoint {
  timestamp: string;
  price: string;
  volume: string | null;
}

export interface MarketHistoryResponse {
  marketId: string;
  contractId: string;
  interval: '1h' | '1d' | '1w';
  data: PricePoint[];
}

import type { Platform, MarketStatus } from './market.js';

/**
 * Types for external platform data transformation
 * Used by integration services (Polymarket, Kalshi) to transform API responses
 */

/**
 * Transformed market data from external platforms
 * This is the intermediate format before storing in database
 */
export interface TransformedMarket {
  externalId: string;
  platform: Platform;
  name: string;
  description: string | null;
  category: string | null;
  status: MarketStatus;
  endDate: Date | null;
  resolutionSource: string | null;
  metadata: Record<string, unknown>;
  contracts: TransformedContract[];
}

/**
 * Transformed contract data from external platforms
 */
export interface TransformedContract {
  externalId: string;
  name: string;
  outcome: string;
  currentPrice: string;
  volume: string;
  liquidity: string;
  metadata: Record<string, unknown>;
}

/**
 * Transformed price history data from external platforms
 */
export interface TransformedPriceHistory {
  timestamp: Date;
  price: string;
  volume: string | null;
}

/**
 * Sync operation result
 */
export interface SyncResult {
  polymarket: number;
  kalshi: number;
  total: number;
}

/**
 * Sync status
 */
export interface SyncStatus {
  isSyncing: boolean;
  isScheduled: boolean;
  intervalMs: number;
}

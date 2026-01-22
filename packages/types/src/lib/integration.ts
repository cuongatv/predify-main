import type { Platform, MarketStatus } from './market.js';

/**
 * Types for external platform data transformation
 * Used by integration services (Polymarket, Kalshi) to transform API responses
 *
 * Hierarchy: TransformedEvent → TransformedMarket → TransformedContract
 */

// ============================================================================
// Event Types
// ============================================================================

/**
 * Transformed event data from external platforms
 * This is the intermediate format before storing in database
 *
 * Polymarket: Event from /events endpoint
 * Kalshi: Event from /events endpoint
 */
export interface TransformedEvent {
  externalId: string;
  platform: Platform;
  name: string;
  description: string | null;
  category: string | null;
  status: MarketStatus;
  startDate: Date | null;
  endDate: Date | null;
  // Polymarket-specific
  slug: string | null;
  // Kalshi-specific
  eventTicker: string | null;
  seriesTicker: string | null;
  mutuallyExclusive: boolean | null;
  metadata: Record<string, unknown>;
  markets: TransformedMarket[];
}

// ============================================================================
// Market Types
// ============================================================================

/**
 * Transformed market data from external platforms
 * This is the intermediate format before storing in database
 *
 * Polymarket: Market within an Event
 * Kalshi: Market within an Event
 */
export interface TransformedMarket {
  externalId: string;
  platform: Platform;
  name: string;
  description: string | null;
  question: string | null;
  status: MarketStatus;
  openTime: Date | null;
  closeTime: Date | null;
  expirationTime: Date | null;
  resolutionSource: string | null;
  result: string | null;
  // Polymarket-specific
  conditionId: string | null;
  marketSlug: string | null;
  // Kalshi-specific
  ticker: string | null;
  marketType: string | null;
  // Aggregated data
  totalVolume: string;
  totalLiquidity: string;
  tags: string[];
  metadata: Record<string, unknown>;
  contracts: TransformedContract[];
}

// ============================================================================
// Contract Types
// ============================================================================

/**
 * Transformed contract data from external platforms
 *
 * Polymarket: Token/Outcome within a Market
 * Kalshi: Yes/No outcome within a Market
 */
export interface TransformedContract {
  externalId: string;
  platform: Platform;
  name: string;
  outcome: string;
  currentPrice: string;
  // Kalshi bid/ask prices
  bidPrice: string | null;
  askPrice: string | null;
  volume: string;
  liquidity: string;
  // Polymarket-specific
  tokenId: string | null;
  clobTokenId: string | null;
  // Resolution
  isWinner: boolean | null;
  metadata: Record<string, unknown>;
}

// ============================================================================
// Series Types (Kalshi-only)
// ============================================================================

/**
 * Transformed series data from Kalshi
 */
export interface TransformedSeries {
  ticker: string;
  name: string;
  description: string | null;
  category: string | null;
  metadata: Record<string, unknown>;
}

// ============================================================================
// Price History Types
// ============================================================================

/**
 * Transformed price history data from external platforms
 */
export interface TransformedPriceHistory {
  timestamp: Date;
  price: string;
  bidPrice: string | null;
  askPrice: string | null;
  volume: string | null;
}

// ============================================================================
// Sync Types
// ============================================================================

/**
 * Sync operation result
 */
export interface SyncResult {
  polymarket: {
    events: number;
    markets: number;
    contracts: number;
  };
  kalshi: {
    series: number;
    events: number;
    markets: number;
    contracts: number;
  };
  total: {
    events: number;
    markets: number;
    contracts: number;
  };
}

/**
 * Sync status
 */
export interface SyncStatus {
  isSyncing: boolean;
  isScheduled: boolean;
  intervalMs: number;
  lastSyncAt: Date | null;
  lastSuccessAt: Date | null;
  errorCount: number;
  lastError: string | null;
}

/**
 * Platform sync status
 */
export interface PlatformSyncStatus {
  platform: Platform;
  lastSyncAt: Date | null;
  lastSuccessAt: Date | null;
  errorCount: number;
  lastError: string | null;
}

// ============================================================================
// Legacy Types (for backward compatibility during migration)
// ============================================================================

/**
 * @deprecated Use TransformedEvent with markets array instead
 * Old format where Market was the top-level entity
 */
export interface LegacyTransformedMarket {
  externalId: string;
  platform: Platform;
  name: string;
  description: string | null;
  category: string | null;
  status: MarketStatus;
  endDate: Date | null;
  resolutionSource: string | null;
  metadata: Record<string, unknown>;
  contracts: LegacyTransformedContract[];
}

/**
 * @deprecated Use TransformedContract instead
 */
export interface LegacyTransformedContract {
  externalId: string;
  name: string;
  outcome: string;
  currentPrice: string;
  volume: string;
  liquidity: string;
  metadata: Record<string, unknown>;
}

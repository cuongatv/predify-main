import type { Platform, MarketStatus } from './market.js';

/**
 * Types for external platform data transformation
 * Used by integration services (Polymarket, Kalshi) to transform API responses
 *
 * Hierarchy: TransformedEvent → TransformedMarket
 * NOTE: Outcomes are stored directly on markets, not as separate contracts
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
  icon: string | null;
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
 *
 * NOTE: Outcome data is stored directly on the market, not as separate contracts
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
  // Polymarket outcome data (stored directly, not as contracts)
  outcomes: string[] | null; // Array of outcome labels: ["Yes", "No"] or ["Trump", "Harris", ...]
  outcomePrices: number[] | null; // Array of prices: [0.45, 0.55]
  clobTokenIds: string[] | null; // Array of token IDs for trading
  // Kalshi-specific
  ticker: string | null;
  marketType: string | null;
  // Kalshi outcome data (binary yes/no)
  yesBid: number | null;
  yesAsk: number | null;
  noBid: number | null;
  noAsk: number | null;
  yesSubTitle: string | null;
  noSubTitle: string | null;
  // Common price data
  lastPrice: number | null;
  bestBid: number | null;
  bestAsk: number | null;
  // Aggregated data
  totalVolume: string;
  volume24h: string;
  volume1w: string;
  volume1m: string;
  totalLiquidity: string;
  icon: string | null;
  tags: string[];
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
  };
  kalshi: {
    series: number;
    events: number;
    markets: number;
  };
  total: {
    events: number;
    markets: number;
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
// Legacy Types (DEPRECATED - kept for backward compatibility during migration)
// ============================================================================

/**
 * @deprecated Use TransformedMarket with outcome fields instead
 * Contract type for backward compatibility only
 */
export interface TransformedContract {
  externalId: string;
  platform: Platform;
  name: string;
  outcome: string;
  currentPrice: string;
  bidPrice: string | null;
  askPrice: string | null;
  volume: string;
  liquidity: string;
  tokenId: string | null;
  clobTokenId: string | null;
  isWinner: boolean | null;
  metadata: Record<string, unknown>;
}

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

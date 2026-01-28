// Platform types
export type Platform = 'polymarket' | 'kalshi';
export type MarketStatus = 'active' | 'closed' | 'resolved';

// ============================================================================
// Core Entities
// ============================================================================

/**
 * Series - Kalshi-only grouping of related events
 */
export interface Series {
  id: string;
  ticker: string;
  name: string;
  description: string | null;
  category: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * EventGroup - Cross-platform linking entity (renamed from MarketGroup)
 * Primary display unit for aggregated event views
 */
export interface EventGroup {
  id: string;
  name: string;
  description: string | null;
  category: string | null;
  slug: string | null;
  matchConfidence: string | null;
  isManualMatch: boolean | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * Event - Polymarket Event / Kalshi Event
 * Groups related markets within a platform
 */
export interface Event {
  id: string;
  platform: Platform;
  externalId: string;
  seriesId: string | null;
  eventGroupId: string | null;
  name: string;
  description: string | null;
  category: string | null;
  status: MarketStatus;
  startDate: string | null;
  endDate: string | null;
  // Polymarket-specific
  slug: string | null;
  // Kalshi-specific
  eventTicker: string | null;
  seriesTicker: string | null;
  mutuallyExclusive: boolean | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * Market - Polymarket Market / Kalshi Market
 * Individual tradable market within an event
 * NOTE: Outcome data stored directly on market, not as separate contracts
 */
export interface Market {
  id: string;
  eventId: string;
  platform: Platform;
  externalId: string;
  name: string;
  description: string | null;
  question: string | null;
  status: MarketStatus;
  openTime: string | null;
  closeTime: string | null;
  expirationTime: string | null;
  resolutionSource: string | null;
  resolvedAt: string | null;
  result: string | null;
  // Polymarket-specific
  conditionId: string | null;
  marketSlug: string | null;
  // Polymarket outcome data (stored directly on market)
  outcomes: string[] | null; // Array of outcome labels: ["Yes", "No"] or ["Trump", "Harris", ...]
  outcomePrices: number[] | null; // Array of prices: [0.45, 0.55]
  clobTokenIds: string[] | null; // Array of token IDs for trading
  // Kalshi-specific
  ticker: string | null;
  marketType: string | null;
  // Kalshi outcome data (binary yes/no)
  yesBid: string | null;
  yesAsk: string | null;
  noBid: string | null;
  noAsk: string | null;
  yesSubTitle: string | null;
  noSubTitle: string | null;
  // Common price data
  lastPrice: string | null;
  bestBid: string | null;
  bestAsk: string | null;
  // Aggregated data
  totalVolume: string;
  totalLiquidity: string;
  tags: unknown[] | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * Contract - Individual tradeable outcome (DEPRECATED - kept for backward compatibility)
 * @deprecated Outcome data is now stored directly on Market
 */
export interface Contract {
  id: string;
  marketId: string;
  platform: Platform;
  externalId: string;
  name: string;
  outcome: string | null;
  currentPrice: string;
  bidPrice: string | null;
  askPrice: string | null;
  volume: string;
  liquidity: string;
  tokenId: string | null;
  clobTokenId: string | null;
  isWinner: boolean | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * Price - Historical price snapshot (DEPRECATED - kept for backward compatibility)
 * @deprecated Will be replaced by market-level price history
 */
export interface Price {
  id: string;
  contractId: string;
  price: string;
  bidPrice: string | null;
  askPrice: string | null;
  volume: string | null;
  timestamp: string;
  createdAt: string;
}

/**
 * MarketActivityEvent - Market activity logs
 */
export interface MarketActivityEvent {
  id: string;
  marketId: string;
  type: string;
  data: Record<string, unknown> | null;
  timestamp: string;
  createdAt: string;
}

// ============================================================================
// Relations Types
// ============================================================================

/**
 * Series with related events
 */
export interface SeriesWithEvents extends Series {
  events: Event[];
}

/**
 * EventGroup with related events from all platforms
 */
export interface EventGroupWithEvents extends EventGroup {
  events: EventWithMarkets[];
}

/**
 * Event with related markets
 */
export interface EventWithMarkets extends Event {
  markets: Market[];
}

// ============================================================================
// API Response Types
// ============================================================================

/**
 * Event group list item (for /event-groups endpoint)
 * Can be a cross-platform group or standalone event
 */
export interface EventGroupListItem {
  id: string;
  name: string;
  description: string | null;
  category: string | null;
  slug: string | null;
  matchConfidence: string | null;
  isManualMatch: boolean | null;
  eventCount: number;
  marketCount: number;
  totalVolume: string;
  totalLiquidity: string;
  endDate: string | null;
  platforms: {
    platform: Platform;
    eventCount: number;
    marketCount?: number;
  }[];
  createdAt: string;
  updatedAt: string;
}

/**
 * Full event group detail response
 */
export interface EventGroupDetail {
  id: string;
  name: string;
  description: string | null;
  category: string | null;
  slug: string | null;
  matchConfidence: string | null;
  isManualMatch: boolean | null;
  eventCount: number;
  marketCount: number;
  totalVolume: string;
  totalLiquidity: string;
  platforms: {
    platform: Platform;
    eventCount: number;
    marketCount: number;
  }[];
  outcomeComparison: OutcomeComparison[];
  events: EventWithMarkets[];
  createdAt: string;
  updatedAt: string;
}

/**
 * Outcome comparison across platforms
 */
export interface OutcomeComparison {
  outcome: string;
  prices: {
    platform: Platform;
    marketId: string;
    price: number | null;
    bidPrice?: number | null;
    askPrice?: number | null;
  }[];
}

/**
 * Price point for charts
 */
export interface PricePoint {
  timestamp: string;
  price: string;
  bidPrice?: string;
  askPrice?: string;
  volume: string | null;
}

/**
 * Market history response for charts
 */
export interface MarketHistoryResponse {
  marketId: string;
  platform: Platform;
  interval: '1h' | '1d' | '1w';
  data: PricePoint[];
}

// ============================================================================
// Legacy Types (DEPRECATED - for backward compatibility during migration)
// ============================================================================

/**
 * @deprecated Use EventGroup instead
 */
export interface MarketGroup extends EventGroup {}

/**
 * @deprecated Use EventGroupWithEvents instead
 */
export interface MarketGroupWithEvents extends EventGroupWithEvents {}

/**
 * @deprecated Use EventGroupListItem instead
 */
export interface MarketListItem {
  id: string;
  type: 'group' | 'event';
  name: string;
  description: string | null;
  category: string | null;
  status: MarketStatus;
  endDate: string | null;
  platforms: Platform[];
  aggregatedVolume: string;
  aggregatedLiquidity: string;
  contractCount: number;
  topOutcome: {
    name: string;
    price: string;
    platform: Platform;
  } | null;
}

/**
 * @deprecated Use EventGroupDetail instead
 */
export interface MarketDetail {
  id: string;
  type: 'group' | 'event';
  name: string;
  description: string | null;
  category: string | null;
  status: MarketStatus;
  platforms: Platform[];
  events: EventWithMarkets[];
  aggregatedVolume: string;
  aggregatedLiquidity: string;
  outcomeComparison: OutcomeComparison[];
}

/**
 * @deprecated Use MarketActivityEvent instead
 */
export type MarketEvent = MarketActivityEvent;

/**
 * @deprecated Use Market with outcome fields instead
 */
export interface MarketWithContracts extends Market {
  contracts: Contract[];
}

/**
 * @deprecated Use Price instead
 */
export type PriceHistory = Price;

/**
 * @deprecated Contracts no longer used
 */
export interface ContractWithPrices extends Contract {
  prices: Price[];
}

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
 * MarketGroup - Cross-platform linking entity
 * Primary display unit for aggregated market views
 */
export interface MarketGroup {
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
  marketGroupId: string | null;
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
  // Kalshi-specific
  ticker: string | null;
  marketType: string | null;
  // Aggregated data
  totalVolume: string;
  totalLiquidity: string;
  tags: unknown[] | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * Contract - Individual tradeable outcome
 * One per outcome for Polymarket, two (Yes/No) for Kalshi
 */
export interface Contract {
  id: string;
  marketId: string;
  platform: Platform;
  externalId: string;
  name: string;
  outcome: string | null;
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
  metadata: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * Price - Historical price snapshot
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
 * MarketActivityEvent - Market activity logs (renamed from Event)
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
 * MarketGroup with related events from all platforms
 */
export interface MarketGroupWithEvents extends MarketGroup {
  events: EventWithMarkets[];
}

/**
 * Event with related markets
 */
export interface EventWithMarkets extends Event {
  markets: MarketWithContracts[];
}

/**
 * Market with contracts
 */
export interface MarketWithContracts extends Market {
  contracts: Contract[];
}

/**
 * Contract with price history
 */
export interface ContractWithPrices extends Contract {
  prices: Price[];
}

// ============================================================================
// API Response Types
// ============================================================================

/**
 * Market index list item (for /markets endpoint)
 * Can be either a MarketGroup (cross-platform) or standalone Event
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
 * Full market detail response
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
 * Outcome comparison across platforms
 */
export interface OutcomeComparison {
  outcome: string;
  prices: {
    platform: Platform;
    price: string;
    bidPrice?: string;
    askPrice?: string;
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
  contractId: string;
  platform: Platform;
  outcome: string;
  interval: '1h' | '1d' | '1w';
  data: PricePoint[];
}

// ============================================================================
// Legacy Types (for backward compatibility during migration)
// ============================================================================

/**
 * @deprecated Use MarketActivityEvent instead
 */
export type MarketEvent = MarketActivityEvent;

/**
 * @deprecated Use Price instead
 */
export type PriceHistory = Price;

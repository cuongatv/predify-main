import { Injectable, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';
import { AxiosError } from 'axios';
import {
  TransformedEvent,
  TransformedMarket,
  TransformedContract,
  TransformedPriceHistory,
} from '../types';

// ============================================================================
// Polymarket API Response Interfaces
// ============================================================================

/**
 * Polymarket Event from /events endpoint
 */
interface PolymarketEvent {
  id: string;
  slug: string;
  title: string;
  description?: string;
  active?: boolean;
  closed?: boolean;
  archived?: boolean;
  new?: boolean;
  featured?: boolean;
  restricted?: boolean;
  end_date_iso?: string;
  tags?: PolymarketTag[];
  markets?: PolymarketMarket[];
  // Additional fields
  category?: string;
  start_date_iso?: string;
  creation_date?: string;
}

/**
 * Polymarket Tag
 */
interface PolymarketTag {
  id?: string;
  label?: string;
  slug?: string;
}

/**
 * Polymarket Market within an Event
 */
interface PolymarketMarket {
  condition_id?: string;
  id?: string;
  question: string;
  description?: string;
  end_date_iso?: string;
  game_start_time?: string;
  market_slug?: string;
  slug?: string;
  outcomes?: string[];
  outcome_prices?: string[];
  volume?: string;
  liquidity?: string;
  active?: boolean;
  closed?: boolean;
  archived?: boolean;
  accepting_orders?: boolean;
  accepting_order_timestamp?: string;
  minimum_order_size?: string;
  minimum_tick_size?: string;
  category?: string;
  tags?: string[];
  tokens?: PolymarketToken[];
  clob_token_ids?: string[];
  resolution_source?: string;
  enable_order_book?: boolean;
  rewards?: PolymarketRewards;
}

/**
 * Polymarket Token (outcome contract)
 */
interface PolymarketToken {
  token_id: string;
  outcome: string;
  price?: string;
  winner?: boolean;
}

/**
 * Polymarket Rewards
 */
interface PolymarketRewards {
  rates?: { asset_address?: string; rewards_daily_rate?: number }[];
  min_size?: string;
  max_spread?: string;
}

/**
 * Polymarket Price History point
 */
interface PolymarketPriceHistory {
  t: number; // timestamp in seconds
  p: number; // price
  v?: number; // volume
}

// ============================================================================
// Service Implementation
// ============================================================================

/**
 * Service for integrating with Polymarket API
 * Implements Event → Market → Contract hierarchy
 */
@Injectable()
export class PolymarketService {
  private readonly logger = new Logger(PolymarketService.name);
  private readonly baseUrl: string;
  private readonly cacheMap = new Map<string, { data: unknown; expiry: number }>();
  private readonly CACHE_TTL = 5 * 60 * 1000; // 5 minutes

  constructor(
    private readonly httpService: HttpService,
    private readonly configService: ConfigService
  ) {
    this.baseUrl =
      this.configService.get<string>('POLYMARKET_API_URL') ||
      'https://gamma-api.polymarket.com';
  }

  // ==========================================================================
  // Event Methods (Primary Entry Point)
  // ==========================================================================

  /**
   * Fetch all active events from Polymarket
   * This is the primary method for syncing data
   */
  async fetchEvents(limit = 50, offset = 0): Promise<TransformedEvent[]> {
    try {
      this.logger.log(
        `Fetching events from Polymarket (limit: ${limit}, offset: ${offset})`
      );

      const cacheKey = `events_${limit}_${offset}`;
      const cached = this.getFromCache<TransformedEvent[]>(cacheKey);
      if (cached) {
        this.logger.log('Returning cached events data');
        return cached;
      }

      const response = await firstValueFrom(
        this.httpService.get(`${this.baseUrl}/events`, {
          params: {
            limit,
            offset,
            closed: false, // Only active events
            order: 'id',
            ascending: false, // Newest first
          },
          timeout: 15000,
        })
      );

      const events = response.data as PolymarketEvent[];
      const transformed = events
        .map((event) => this.transformEvent(event))
        .filter((event): event is TransformedEvent => event !== null);

      this.setCache(cacheKey, transformed);
      this.logger.log(
        `Successfully fetched ${transformed.length} events from Polymarket (${events.length - transformed.length} skipped)`
      );

      return transformed;
    } catch (error) {
      return this.handleError(error, 'fetchEvents', []);
    }
  }

  /**
   * Fetch a specific event by slug
   */
  async fetchEventBySlug(slug: string): Promise<TransformedEvent | null> {
    try {
      this.logger.log(`Fetching event ${slug} from Polymarket`);

      const cacheKey = `event_slug_${slug}`;
      const cached = this.getFromCache<TransformedEvent>(cacheKey);
      if (cached) {
        this.logger.log('Returning cached event data');
        return cached;
      }

      const response = await firstValueFrom(
        this.httpService.get(`${this.baseUrl}/events/slug/${slug}`, {
          timeout: 10000,
        })
      );

      const event = response.data as PolymarketEvent;
      const transformed = this.transformEvent(event);

      if (transformed) {
        this.setCache(cacheKey, transformed);
      }

      this.logger.log(`Successfully fetched event ${slug} from Polymarket`);
      return transformed;
    } catch (error) {
      return this.handleError(error, 'fetchEventBySlug', null);
    }
  }

  /**
   * Fetch a specific event by ID
   */
  async fetchEventById(eventId: string): Promise<TransformedEvent | null> {
    try {
      this.logger.log(`Fetching event ID ${eventId} from Polymarket`);

      const cacheKey = `event_id_${eventId}`;
      const cached = this.getFromCache<TransformedEvent>(cacheKey);
      if (cached) {
        this.logger.log('Returning cached event data');
        return cached;
      }

      const response = await firstValueFrom(
        this.httpService.get(`${this.baseUrl}/events/${eventId}`, {
          timeout: 10000,
        })
      );

      const event = response.data as PolymarketEvent;
      const transformed = this.transformEvent(event);

      if (transformed) {
        this.setCache(cacheKey, transformed);
      }

      this.logger.log(`Successfully fetched event ID ${eventId} from Polymarket`);
      return transformed;
    } catch (error) {
      return this.handleError(error, 'fetchEventById', null);
    }
  }

  // ==========================================================================
  // Market Methods (Secondary - for specific market lookups)
  // ==========================================================================

  /**
   * Fetch markets directly (for backward compatibility and specific lookups)
   * Note: Prefer fetchEvents() for comprehensive data sync
   */
  async fetchMarkets(limit = 100, offset = 0): Promise<TransformedMarket[]> {
    try {
      this.logger.log(
        `Fetching markets from Polymarket (limit: ${limit}, offset: ${offset})`
      );

      const cacheKey = `markets_${limit}_${offset}`;
      const cached = this.getFromCache<TransformedMarket[]>(cacheKey);
      if (cached) {
        this.logger.log('Returning cached markets data');
        return cached;
      }

      const response = await firstValueFrom(
        this.httpService.get(`${this.baseUrl}/markets`, {
          params: {
            limit,
            offset,
            active: true,
          },
          timeout: 10000,
        })
      );

      const markets = response.data as PolymarketMarket[];
      const transformed = markets
        .map((market) => this.transformMarket(market))
        .filter((market): market is TransformedMarket => market !== null);

      this.setCache(cacheKey, transformed);
      this.logger.log(
        `Successfully fetched ${transformed.length} markets from Polymarket`
      );

      return transformed;
    } catch (error) {
      return this.handleError(error, 'fetchMarkets', []);
    }
  }

  /**
   * Fetch a specific market by condition ID or slug
   */
  async fetchMarketBySlug(slug: string): Promise<TransformedMarket | null> {
    try {
      this.logger.log(`Fetching market ${slug} from Polymarket`);

      const cacheKey = `market_slug_${slug}`;
      const cached = this.getFromCache<TransformedMarket>(cacheKey);
      if (cached) {
        this.logger.log('Returning cached market data');
        return cached;
      }

      const response = await firstValueFrom(
        this.httpService.get(`${this.baseUrl}/markets/slug/${slug}`, {
          timeout: 10000,
        })
      );

      const market = response.data as PolymarketMarket;
      const transformed = this.transformMarket(market);

      if (transformed) {
        this.setCache(cacheKey, transformed);
      }

      this.logger.log(`Successfully fetched market ${slug} from Polymarket`);
      return transformed;
    } catch (error) {
      return this.handleError(error, 'fetchMarketBySlug', null);
    }
  }

  /**
   * Fetch a specific market by ID (condition_id)
   */
  async fetchMarketById(externalId: string): Promise<TransformedMarket | null> {
    try {
      this.logger.log(`Fetching market ${externalId} from Polymarket`);

      const cacheKey = `market_${externalId}`;
      const cached = this.getFromCache<TransformedMarket>(cacheKey);
      if (cached) {
        this.logger.log('Returning cached market data');
        return cached;
      }

      const response = await firstValueFrom(
        this.httpService.get(`${this.baseUrl}/markets/${externalId}`, {
          timeout: 10000,
        })
      );

      const market = response.data as PolymarketMarket;
      const transformed = this.transformMarket(market);

      if (transformed) {
        this.setCache(cacheKey, transformed);
      }

      this.logger.log(`Successfully fetched market ${externalId} from Polymarket`);
      return transformed;
    } catch (error) {
      return this.handleError(error, 'fetchMarketById', null);
    }
  }

  // ==========================================================================
  // Price History Methods
  // ==========================================================================

  /**
   * Fetch price history for a specific token/contract
   */
  async fetchPriceHistory(
    tokenId: string,
    startTime?: Date,
    endTime?: Date
  ): Promise<TransformedPriceHistory[]> {
    try {
      this.logger.log(
        `Fetching price history for token ${tokenId} from Polymarket`
      );

      const params: Record<string, number> = {};
      if (startTime) params.startTs = Math.floor(startTime.getTime() / 1000);
      if (endTime) params.endTs = Math.floor(endTime.getTime() / 1000);

      const response = await firstValueFrom(
        this.httpService.get(`${this.baseUrl}/prices/${tokenId}`, {
          params,
          timeout: 10000,
        })
      );

      const priceHistory = response.data as PolymarketPriceHistory[];
      const transformed = priceHistory.map((price) =>
        this.transformPriceHistory(price)
      );

      this.logger.log(
        `Successfully fetched ${transformed.length} price points for token ${tokenId}`
      );

      return transformed;
    } catch (error) {
      return this.handleError(error, 'fetchPriceHistory', []);
    }
  }

  // ==========================================================================
  // Transformation Methods
  // ==========================================================================

  /**
   * Transform Polymarket Event to TransformedEvent
   */
  private transformEvent(event: PolymarketEvent): TransformedEvent | null {
    if (!event.id) {
      this.logger.warn(`Skipping event without ID: ${event.title}`);
      return null;
    }

    // Determine event status
    let status: 'active' | 'closed' | 'resolved' = 'active';
    if (event.closed) {
      status = 'closed';
    } else if (event.archived) {
      status = 'resolved';
    } else if (event.active === false) {
      status = 'closed';
    }

    // Parse dates
    let endDate: Date | null = null;
    if (event.end_date_iso) {
      endDate = new Date(event.end_date_iso);
    }

    let startDate: Date | null = null;
    if (event.start_date_iso) {
      startDate = new Date(event.start_date_iso);
    } else if (event.creation_date) {
      startDate = new Date(event.creation_date);
    }

    // Get category from tags
    const category = event.tags?.[0]?.label || event.category || null;

    // Transform markets within this event
    const markets: TransformedMarket[] = [];
    if (event.markets && event.markets.length > 0) {
      for (const market of event.markets) {
        const transformedMarket = this.transformMarket(market);
        if (transformedMarket) {
          markets.push(transformedMarket);
        }
      }
    }

    return {
      externalId: event.id,
      platform: 'polymarket',
      name: event.title,
      description: event.description || null,
      category,
      status,
      startDate,
      endDate,
      slug: event.slug || null,
      // Kalshi-specific fields (null for Polymarket)
      eventTicker: null,
      seriesTicker: null,
      mutuallyExclusive: null,
      metadata: {
        tags: event.tags?.map((t) => t.label).filter(Boolean) || [],
        featured: event.featured,
        restricted: event.restricted,
        new: event.new,
      },
      markets,
    };
  }

  /**
   * Transform Polymarket Market to TransformedMarket
   */
  private transformMarket(market: PolymarketMarket): TransformedMarket | null {
    // Get external ID - prefer condition_id for markets
    const externalId =
      market.condition_id || market.id || market.market_slug || market.slug;

    if (!externalId) {
      this.logger.warn(`Skipping market without external ID: ${market.question}`);
      return null;
    }

    // Transform contracts
    const contracts = this.transformContracts(market, externalId);

    // Determine market status
    let status: 'active' | 'closed' | 'resolved' = 'active';
    if (market.closed) {
      status = 'closed';
    } else if (market.archived) {
      status = 'resolved';
    } else if (market.active === false) {
      status = 'closed';
    }

    // Parse dates
    let closeTime: Date | null = null;
    if (market.end_date_iso) {
      closeTime = new Date(market.end_date_iso);
    } else if (market.game_start_time) {
      closeTime = new Date(market.game_start_time);
    }

    let openTime: Date | null = null;
    if (market.accepting_order_timestamp) {
      openTime = new Date(market.accepting_order_timestamp);
    }

    return {
      externalId,
      platform: 'polymarket',
      name: market.question,
      description: market.description || null,
      question: market.question,
      status,
      openTime,
      closeTime,
      expirationTime: closeTime, // Polymarket uses same as closeTime
      resolutionSource: market.resolution_source || null,
      result: null, // Set during resolution
      // Polymarket-specific
      conditionId: market.condition_id || null,
      marketSlug: market.market_slug || market.slug || null,
      // Kalshi-specific (null for Polymarket)
      ticker: null,
      marketType: null,
      // Aggregated data
      totalVolume: market.volume || '0',
      totalLiquidity: market.liquidity || '0',
      tags: market.tags || [],
      metadata: {
        outcomes: market.outcomes || [],
        accepting_orders: market.accepting_orders,
        enable_order_book: market.enable_order_book,
        minimum_order_size: market.minimum_order_size,
        minimum_tick_size: market.minimum_tick_size,
        rewards: market.rewards,
      },
      contracts,
    };
  }

  /**
   * Transform Polymarket tokens/outcomes to contracts
   */
  private transformContracts(
    market: PolymarketMarket,
    marketExternalId: string
  ): TransformedContract[] {
    const contracts: TransformedContract[] = [];

    // Method 1: Use tokens array (preferred - has full token details)
    if (market.tokens && market.tokens.length > 0) {
      for (let i = 0; i < market.tokens.length; i++) {
        const token = market.tokens[i];
        if (!token.token_id) continue;

        contracts.push({
          externalId: token.token_id,
          platform: 'polymarket',
          name: `${market.question} - ${token.outcome}`,
          outcome: token.outcome,
          currentPrice: token.price || '0',
          bidPrice: null, // Polymarket doesn't have order book bid/ask
          askPrice: null,
          volume: market.volume || '0',
          liquidity: market.liquidity || '0',
          tokenId: token.token_id,
          clobTokenId: market.clob_token_ids?.[i] || null,
          isWinner: token.winner ?? null,
          metadata: {},
        });
      }
    }
    // Method 2: Use outcomes and outcome_prices arrays (fallback)
    else if (market.outcomes && market.outcome_prices) {
      for (let i = 0; i < market.outcomes.length; i++) {
        const tokenId = market.clob_token_ids?.[i] || `${marketExternalId}_${i}`;
        contracts.push({
          externalId: tokenId,
          platform: 'polymarket',
          name: `${market.question} - ${market.outcomes[i]}`,
          outcome: market.outcomes[i],
          currentPrice: market.outcome_prices[i] || '0',
          bidPrice: null,
          askPrice: null,
          volume: market.volume || '0',
          liquidity: market.liquidity || '0',
          tokenId: null, // Not available in this format
          clobTokenId: market.clob_token_ids?.[i] || null,
          isWinner: null,
          metadata: {},
        });
      }
    }

    return contracts;
  }

  /**
   * Transform Polymarket price history to TransformedPriceHistory
   */
  private transformPriceHistory(
    price: PolymarketPriceHistory
  ): TransformedPriceHistory {
    return {
      timestamp: new Date(price.t * 1000), // Convert seconds to milliseconds
      price: price.p.toString(),
      bidPrice: null, // Polymarket doesn't have bid/ask
      askPrice: null,
      volume: price.v ? price.v.toString() : null,
    };
  }

  // ==========================================================================
  // Cache Management
  // ==========================================================================

  /**
   * Get data from cache if not expired
   */
  private getFromCache<T>(key: string): T | null {
    const cached = this.cacheMap.get(key);
    if (cached && cached.expiry > Date.now()) {
      return cached.data as T;
    }
    if (cached) {
      this.cacheMap.delete(key);
    }
    return null;
  }

  /**
   * Set data in cache with TTL
   */
  private setCache(key: string, data: unknown): void {
    this.cacheMap.set(key, {
      data,
      expiry: Date.now() + this.CACHE_TTL,
    });
  }

  /**
   * Clear all cache
   */
  clearCache(): void {
    this.cacheMap.clear();
    this.logger.log('Cache cleared');
  }

  // ==========================================================================
  // Error Handling
  // ==========================================================================

  /**
   * Handle API errors with proper logging
   */
  private handleError<T>(error: unknown, method: string, defaultValue: T): T {
    if (error instanceof AxiosError) {
      if (error.response) {
        const status = error.response.status;
        const message =
          (error.response.data as { message?: string })?.message || error.message;

        if (status === 429) {
          this.logger.warn(`Rate limited by Polymarket API in ${method}`);
        } else if (status === 404) {
          this.logger.warn(`Resource not found in ${method}: ${message}`);
        } else if (status >= 500) {
          this.logger.error(
            `Polymarket API server error in ${method}: ${status} - ${message}`
          );
        } else {
          this.logger.error(
            `Polymarket API error in ${method}: ${status} - ${message}`
          );
        }
      } else if (error.request) {
        this.logger.error(`Network error in ${method}: ${error.message}`);
      } else {
        this.logger.error(`Error in ${method}: ${error.message}`);
      }
    } else {
      this.logger.error(`Unexpected error in ${method}:`, error);
    }

    return defaultValue;
  }
}

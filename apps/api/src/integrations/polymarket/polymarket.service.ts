import { Injectable, Logger } from '@nestjs/common';
import { Polymarket } from '@predify/types';
import { TransformedEvent, TransformedMarket } from '../types';
import { PolymarketApiService } from './polymarket-api.service';

// ============================================================================
// Service Implementation
// ============================================================================

/**
 * Service for transforming Polymarket data to unified DB model
 * Implements Event → Market hierarchy with outcome data stored on markets
 *
 * IMPORTANT: Uses PolymarketApiService for all raw API calls
 * This service only handles transformation logic
 */
@Injectable()
export class PolymarketService {
  private readonly logger = new Logger(PolymarketService.name);
  private readonly cacheMap = new Map<
    string,
    { data: unknown; expiry: number }
  >();
  private readonly CACHE_TTL = 5 * 60 * 1000; // 5 minutes

  constructor(private readonly polymarketApiService: PolymarketApiService) {}

  // ==========================================================================
  // Event Methods (Primary Entry Point)
  // ==========================================================================

  /**
   * Fetch ALL active events from Polymarket via paginated offset loop.
   * Designed for full sync — bypasses the in-memory cache to ensure fresh data.
   * Yields one page at a time so the caller can persist each page before fetching the next.
   *
   * Pagination flow:
   *   offset=0 → yields page[0] (up to PAGE_SIZE events)
   *   offset=PAGE_SIZE → yields page[1]
   *   stops when: response.length < PAGE_SIZE (last page) OR page count = MAX_PAGES
   *
   * Sorted by volume24hr desc — first pages = highest-volume events.
   * MAX_PAGES=4 yields ≤1,200 events (top by volume). Raise to recover more.
   */
  async *fetchAllEvents(): AsyncGenerator<TransformedEvent[]> {
    const PAGE_SIZE = 300;
    const MAX_PAGES = 4; // ≤1,200 events — sorted volume24hr desc, so top events first

    for (let page = 0; page < MAX_PAGES; page++) {
      const offset = page * PAGE_SIZE;
      this.logger.log(`fetchAllEvents: fetching page ${page + 1} (offset=${offset})`);

      const rawEvents = await this.polymarketApiService.listEvents({
        limit: PAGE_SIZE,
        offset,
        active: true,
        closed: false,
        order: 'volume24hr',
        ascending: false,
      });

      if (rawEvents.length === 0) break;

      const transformed = rawEvents
        .map((e) => this.transformEvent(e))
        .filter((e): e is TransformedEvent => e !== null);

      yield transformed;

      if (rawEvents.length < PAGE_SIZE) break; // Last page — no need to fetch next

      if (page === MAX_PAGES - 1) {
        this.logger.warn(
          `fetchAllEvents: reached MAX_PAGES=${MAX_PAGES} — some events may not have been fetched`,
        );
      }
    }
  }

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

      const events = await this.polymarketApiService.listEvents({
        limit,
        offset,
        active: true,
        closed: false, // Only active events
        order: 'volume24hr',
        ascending: false, // Newest first
      });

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

      const event = await this.polymarketApiService.getEventBySlug(slug);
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

      const event = await this.polymarketApiService.getEventById(eventId);
      const transformed = this.transformEvent(event);

      if (transformed) {
        this.setCache(cacheKey, transformed);
      }

      this.logger.log(
        `Successfully fetched event ID ${eventId} from Polymarket`
      );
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

      const markets = await this.polymarketApiService.listMarkets({
        limit,
        offset,
      });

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
   * Fetch a specific market by slug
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

      const market = await this.polymarketApiService.getMarketBySlug(slug);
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

      const market = await this.polymarketApiService.getMarketById(externalId);
      const transformed = this.transformMarket(market);

      if (transformed) {
        this.setCache(cacheKey, transformed);
      }

      this.logger.log(
        `Successfully fetched market ${externalId} from Polymarket`
      );
      return transformed;
    } catch (error) {
      return this.handleError(error, 'fetchMarketById', null);
    }
  }

  // ==========================================================================
  // Transformation Methods
  // ==========================================================================

  /**
   * Transform Polymarket Event to TransformedEvent
   */
  private transformEvent(event: Polymarket.Event): TransformedEvent | null {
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

    // Parse dates (new types use Date objects directly)
    const endDate: Date | null = event.endDate ? new Date(event.endDate) : null;
    const startDate: Date | null = event.startDate
      ? new Date(event.startDate)
      : event.creationDate
        ? new Date(event.creationDate)
        : null;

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
      icon: event.icon || null,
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
   * NOTE: Outcome data stored directly on market, not as contracts
   */
  private transformMarket(market: Polymarket.Market): TransformedMarket | null {
    // Get external ID - prefer conditionId for markets
    const externalId = market.conditionId || market.id || market.slug;

    if (!externalId) {
      this.logger.warn(
        `Skipping market without external ID: ${market.question}`
      );
      return null;
    }

    // Determine market status
    let status: 'active' | 'closed' | 'resolved' = 'active';
    if (market.closed) {
      status = 'closed';
    } else if (market.archived) {
      status = 'resolved';
    } else if (market.active === false) {
      status = 'closed';
    }

    // Parse dates (new types use Date objects)
    const closeTime: Date | null = market.endDate
      ? new Date(market.endDate)
      : null;
    const openTime: Date | null = market.startDate
      ? new Date(market.startDate)
      : null;

    // Parse JSON string fields for outcome data
    const outcomes = this.parseJsonArray<string>(market.outcomes);
    const outcomePricesStr = this.parseJsonArray<string>(market.outcomePrices);
    const outcomePrices = outcomePricesStr.map((p) => parseFloat(p) || 0);
    const clobTokenIds = this.parseJsonArray<string>(market.clobTokenIds);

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
      resolutionSource: market.resolutionSource || null,
      result: null, // Set during resolution
      // Polymarket-specific
      conditionId: market.conditionId || null,
      marketSlug: market.slug || null,
      // Polymarket outcome data (stored directly on market)
      outcomes: outcomes.length > 0 ? outcomes : null,
      outcomePrices: outcomePrices.length > 0 ? outcomePrices : null,
      clobTokenIds: clobTokenIds.length > 0 ? clobTokenIds : null,
      // Kalshi-specific (null for Polymarket)
      ticker: null,
      marketType: market.marketType || null,
      yesBid: null,
      yesAsk: null,
      noBid: null,
      noAsk: null,
      yesSubTitle: null,
      noSubTitle: null,
      // Common price data
      lastPrice: market.lastTradePrice || null,
      bestBid: market.bestBid || null,
      bestAsk: market.bestAsk || null,
      // Aggregated data
      totalVolume: String(market.volumeNum || market.volume || '0'),
      volume24h: String(market.volume24hr || '0'),
      volume1w: String(market.volume1wk || '0'),
      volume1m: String(market.volume1mo || '0'),
      totalLiquidity: String(market.liquidityNum || market.liquidity || '0'),
      icon: market.image || market.icon || null,
      tags: [],
      metadata: {
        category: market.category,
      },
    };
  }

  /**
   * Parse JSON string to array (handles Polymarket's JSON-encoded arrays)
   */
  private parseJsonArray<T>(
    jsonString: string | undefined | null
  ): T[] {
    if (!jsonString) return [];
    try {
      const parsed = JSON.parse(jsonString);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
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
    if (error instanceof Error) {
      this.logger.error(`Error in ${method}: ${error.message}`);
    } else {
      this.logger.error(`Unexpected error in ${method}:`, error);
    }

    return defaultValue;
  }
}

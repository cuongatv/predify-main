import { Injectable, Logger } from '@nestjs/common';
import { Kalshi } from '@predify/types';
import { TransformedSeries, TransformedEvent, TransformedMarket } from '../types';
import { KalshiApiService } from './kalshi-api.service';

// ============================================================================
// Service Implementation
// ============================================================================

/**
 * Service for transforming Kalshi data to unified DB model
 * Implements Series → Event → Market hierarchy with outcome data stored on markets
 *
 * IMPORTANT: Uses KalshiApiService for all raw API calls
 * This service only handles transformation logic
 *
 * @see https://docs.kalshi.com/getting_started/quick_start_market_data
 */
@Injectable()
export class KalshiService {
  private readonly logger = new Logger(KalshiService.name);
  private readonly cacheMap = new Map<
    string,
    { data: unknown; expiry: number }
  >();
  private readonly CACHE_TTL = 5 * 60 * 1000; // 5 minutes

  constructor(private readonly kalshiApiService: KalshiApiService) {}

  // ==========================================================================
  // Series Methods
  // ==========================================================================

  /**
   * Fetch all series from Kalshi
   * Note: Kalshi Series API does not support pagination (no limit/cursor params)
   */
  async fetchSeries(params?: Kalshi.ListSeriesParams): Promise<TransformedSeries[]> {
    try {
      this.logger.log('Fetching series from Kalshi');

      const cacheKey = `series_${params?.category || 'all'}_${params?.tags || 'all'}`;
      const cached = this.getFromCache<TransformedSeries[]>(cacheKey);
      if (cached) {
        this.logger.log('Returning cached series data');
        return cached;
      }

      const series = await this.kalshiApiService.getSeriesList(params);
      const transformed = series.map((s) => this.transformSeries(s));

      this.setCache(cacheKey, transformed);
      this.logger.log(
        `Successfully fetched ${transformed.length} series from Kalshi`
      );

      return transformed;
    } catch (error) {
      return this.handleError(error, 'fetchSeries', []);
    }
  }

  /**
   * Fetch a specific series by ticker
   */
  async fetchSeriesByTicker(ticker: string): Promise<TransformedSeries | null> {
    try {
      this.logger.log(`Fetching series ${ticker} from Kalshi`);

      const cacheKey = `series_${ticker}`;
      const cached = this.getFromCache<TransformedSeries>(cacheKey);
      if (cached) {
        this.logger.log('Returning cached series data');
        return cached;
      }

      const series = await this.kalshiApiService.getSeries(ticker);
      if (!series) {
        this.logger.warn(`Series ${ticker} not found`);
        return null;
      }

      const transformed = this.transformSeries(series);

      this.setCache(cacheKey, transformed);
      this.logger.log(`Successfully fetched series ${ticker} from Kalshi`);

      return transformed;
    } catch (error) {
      return this.handleError(error, 'fetchSeriesByTicker', null);
    }
  }

  // ==========================================================================
  // Event Methods (Primary Entry Point)
  // ==========================================================================

  /**
   * Fetch ALL active events from Kalshi via cursor-based pagination.
   * Designed for full sync — bypasses the in-memory cache to ensure fresh data.
   * Yields one page at a time so the caller can persist each page before fetching the next.
   *
   * Pagination flow:
   *   cursor=undefined → yields page[0], receives cursor_1
   *   cursor=cursor_1  → yields page[1], receives cursor_2
   *   stops when: cursor is '' (empty string = last page) OR page count = MAX_PAGES
   *
   * MAX_PAGES=5 yields ≤1,000 events. Raise to recover more of the catalogue.
   */
  async *fetchAllEvents(): AsyncGenerator<TransformedEvent[]> {
    const PAGE_SIZE = 200; // Kalshi max
    const MAX_PAGES = 5; // ≤1,000 events. Raise to sync more.
    let cursor: string | undefined = undefined;

    for (let page = 0; page < MAX_PAGES; page++) {
      this.logger.log(`fetchAllEvents: fetching page ${page + 1}${cursor ? ` (cursor=${cursor})` : ''}`);

      const response = await this.kalshiApiService.getEventsPage({
        limit: PAGE_SIZE,
        status: 'open',
        with_nested_markets: true,
        cursor,
      });

      if (response.events.length === 0) break;

      const transformed = response.events
        .map((e) => this.transformEvent(e))
        .filter((e): e is TransformedEvent => e !== null);

      yield transformed;

      // Empty cursor string means we've reached the last page
      if (!response.cursor) break;
      cursor = response.cursor;

      if (page === MAX_PAGES - 1) {
        this.logger.warn(
          `fetchAllEvents: reached MAX_PAGES=${MAX_PAGES} — some events may not have been fetched`,
        );
      }
    }
  }

  /**
   * Fetch all active events from Kalshi
   * This is the primary method for syncing data
   */
  async fetchEvents(
    limit = 100,
    cursor?: string
  ): Promise<TransformedEvent[]> {
    try {
      this.logger.log(`Fetching events from Kalshi (limit: ${limit})`);

      const cacheKey = `events_${limit}_${cursor || 'start'}`;
      const cached = this.getFromCache<TransformedEvent[]>(cacheKey);
      if (cached) {
        this.logger.log('Returning cached events data');
        return cached;
      }

      const params: Kalshi.ListEventsParams = {
        limit,
        status: 'open',
        with_nested_markets: true,
      };
      if (cursor) params.cursor = cursor;

      const events = await this.kalshiApiService.getEvents(params);
      const transformed = events
        .map((event) => this.transformEvent(event))
        .filter((event): event is TransformedEvent => event !== null);

      this.setCache(cacheKey, transformed);
      this.logger.log(
        `Successfully fetched ${transformed.length} events from Kalshi`
      );

      return transformed;
    } catch (error) {
      return this.handleError(error, 'fetchEvents', []);
    }
  }

  /**
   * Fetch a specific event by ticker
   */
  async fetchEventByTicker(
    eventTicker: string
  ): Promise<TransformedEvent | null> {
    try {
      this.logger.log(`Fetching event ${eventTicker} from Kalshi`);

      const cacheKey = `event_${eventTicker}`;
      const cached = this.getFromCache<TransformedEvent>(cacheKey);
      if (cached) {
        this.logger.log('Returning cached event data');
        return cached;
      }

      const event = await this.kalshiApiService.getEvent(eventTicker, {
        with_nested_markets: true,
      });

      if (!event) {
        this.logger.warn(`Event ${eventTicker} not found`);
        return null;
      }

      const transformed = this.transformEvent(event);

      if (transformed) {
        this.setCache(cacheKey, transformed);
      }

      this.logger.log(`Successfully fetched event ${eventTicker} from Kalshi`);
      return transformed;
    } catch (error) {
      return this.handleError(error, 'fetchEventByTicker', null);
    }
  }

  // ==========================================================================
  // Market Methods (Secondary - for specific market lookups)
  // ==========================================================================

  /**
   * Fetch markets directly (for backward compatibility)
   * Note: Prefer fetchEvents() for comprehensive data sync
   */
  async fetchMarkets(
    limit = 100,
    cursor?: string
  ): Promise<TransformedMarket[]> {
    try {
      this.logger.log(`Fetching markets from Kalshi (limit: ${limit})`);

      const cacheKey = `markets_${limit}_${cursor || 'start'}`;
      const cached = this.getFromCache<TransformedMarket[]>(cacheKey);
      if (cached) {
        this.logger.log('Returning cached markets data');
        return cached;
      }

      const params: Kalshi.ListMarketsParams = {
        limit,
        status: 'open',
      };
      if (cursor) params.cursor = cursor;

      const markets = await this.kalshiApiService.getMarkets(params);
      const transformed = markets
        .map((market) => this.transformMarket(market))
        .filter((market): market is TransformedMarket => market !== null);

      this.setCache(cacheKey, transformed);
      this.logger.log(
        `Successfully fetched ${transformed.length} markets from Kalshi`
      );

      return transformed;
    } catch (error) {
      return this.handleError(error, 'fetchMarkets', []);
    }
  }

  /**
   * Fetch a specific market by ticker
   */
  async fetchMarketById(ticker: string): Promise<TransformedMarket | null> {
    try {
      this.logger.log(`Fetching market ${ticker} from Kalshi`);

      const cacheKey = `market_${ticker}`;
      const cached = this.getFromCache<TransformedMarket>(cacheKey);
      if (cached) {
        this.logger.log('Returning cached market data');
        return cached;
      }

      const market = await this.kalshiApiService.getMarket(ticker);

      if (!market) {
        this.logger.warn(`Market ${ticker} not found`);
        return null;
      }

      const transformed = this.transformMarket(market);

      if (transformed) {
        this.setCache(cacheKey, transformed);
      }

      this.logger.log(`Successfully fetched market ${ticker} from Kalshi`);
      return transformed;
    } catch (error) {
      return this.handleError(error, 'fetchMarketById', null);
    }
  }

  // ==========================================================================
  // Transformation Methods
  // ==========================================================================

  /**
   * Transform Kalshi Series to TransformedSeries
   */
  private transformSeries(series: Kalshi.Serie): TransformedSeries {
    return {
      ticker: series.ticker,
      name: series.title,
      description: null,
      category: series.category || null,
      metadata: {
        frequency: series.frequency,
        tags: series.tags || [],
      },
    };
  }

  /**
   * Transform Kalshi Event to TransformedEvent
   */
  private transformEvent(event: Kalshi.Event): TransformedEvent | null {
    if (!event.event_ticker) {
      this.logger.warn(`Skipping event without ticker: ${event.title}`);
      return null;
    }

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

    // Determine event status from markets
    let status: 'active' | 'closed' | 'resolved' = 'active';
    if (markets.length > 0) {
      const firstMarketStatus = markets[0].status;
      if (firstMarketStatus === 'resolved') {
        status = 'resolved';
      } else if (firstMarketStatus === 'closed') {
        status = 'closed';
      }
    }

    // Parse end date
    let endDate: Date | null = null;
    if (event.strike_date) {
      endDate = new Date(event.strike_date);
    } else if (markets.length > 0 && markets[0].closeTime) {
      endDate = markets[0].closeTime;
    }

    return {
      externalId: event.event_ticker,
      platform: 'kalshi',
      name: event.title,
      description: event.sub_title || null,
      category: event.category || null,
      status,
      startDate: null,
      endDate,
      // Polymarket-specific (null for Kalshi)
      slug: null,
      // Kalshi-specific
      eventTicker: event.event_ticker,
      seriesTicker: event.series_ticker,
      mutuallyExclusive: event.mutually_exclusive ?? null,
      icon: null,
      metadata: {},
      markets,
    };
  }

  /**
   * Transform Kalshi Market to TransformedMarket
   * NOTE: Outcome data (yes/no prices) stored directly on market, not as contracts
   */
  private transformMarket(market: Kalshi.Market): TransformedMarket | null {
    if (!market.ticker) {
      this.logger.warn(`Skipping market without ticker: ${market.title}`);
      return null;
    }

    // Determine market status
    let status: 'active' | 'closed' | 'resolved' = 'active';
    if (market.status === 'settled') {
      status = 'resolved';
    } else if (market.status === 'closed' || market.status === 'finalized') {
      status = 'closed';
    }

    // Parse dates
    let openTime: Date | null = null;
    if (market.open_time) {
      openTime = new Date(market.open_time);
    }

    let closeTime: Date | null = null;
    if (market.close_time) {
      closeTime = new Date(market.close_time);
    }

    let expirationTime: Date | null = null;
    if (market.expected_expiration_time) {
      expirationTime = new Date(market.expected_expiration_time);
    } else if (market.latest_expiration_time) {
      expirationTime = new Date(market.latest_expiration_time);
    }

    // Calculate total volume and liquidity
    const totalVolume = market.volume?.toString() || '0';
    const totalLiquidity = market.liquidity?.toString() || '0';

    // Convert Kalshi prices (cents 0-100) to decimal (0-1)
    const yesBid = market.yes_bid != null ? market.yes_bid / 100 : null;
    const yesAsk = market.yes_ask != null ? market.yes_ask / 100 : null;
    const noBid = market.no_bid != null ? market.no_bid / 100 : null;
    const noAsk = market.no_ask != null ? market.no_ask / 100 : null;
    const lastPrice =
      market.last_price != null ? market.last_price / 100 : null;

    return {
      externalId: market.ticker,
      platform: 'kalshi',
      name: market.title,
      description: market.subtitle || null,
      question: market.title,
      status,
      openTime,
      closeTime,
      expirationTime,
      resolutionSource: null,
      result: market.result || null,
      // Polymarket-specific (null for Kalshi)
      conditionId: null,
      marketSlug: null,
      // Polymarket outcome data (null for Kalshi)
      outcomes: null,
      outcomePrices: null,
      clobTokenIds: null,
      // Kalshi-specific
      ticker: market.ticker,
      marketType: market.market_type || null,
      // Kalshi outcome data (binary yes/no) - stored directly on market
      yesBid,
      yesAsk,
      noBid,
      noAsk,
      yesSubTitle: market.yes_sub_title || null,
      noSubTitle: market.no_sub_title || null,
      // Common price data
      lastPrice,
      bestBid: yesBid, // Use yes_bid as best_bid for Kalshi
      bestAsk: yesAsk, // Use yes_ask as best_ask for Kalshi
      // Aggregated data
      totalVolume,
      volume24h: market.volume_24h?.toString() || '0',
      volume1w: '0',
      volume1m: '0',
      totalLiquidity,
      icon: null,
      tags: [],
      metadata: {
        event_ticker: market.event_ticker,
        strike_type: market.strike_type,
        floor_strike: market.floor_strike,
        cap_strike: market.cap_strike,
        open_interest: market.open_interest,
      },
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
    if (error instanceof Error) {
      this.logger.error(`Error in ${method}: ${error.message}`);
    } else {
      this.logger.error(`Unexpected error in ${method}:`, error);
    }

    return defaultValue;
  }
}

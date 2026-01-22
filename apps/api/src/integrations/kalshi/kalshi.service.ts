import { Injectable, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';
import { AxiosError } from 'axios';
import {
  TransformedSeries,
  TransformedEvent,
  TransformedMarket,
  TransformedContract,
  TransformedPriceHistory,
} from '../types';

// ============================================================================
// Kalshi API Response Interfaces
// ============================================================================

/**
 * Kalshi Series from API
 */
interface KalshiSeries {
  ticker: string;
  title: string;
  category?: string;
  frequency?: string;
  tags?: string[];
}

/**
 * Kalshi Event from API
 */
interface KalshiEvent {
  event_ticker: string;
  series_ticker: string;
  title: string;
  sub_title?: string;
  category?: string;
  mutually_exclusive?: boolean;
  strike_date?: string;
  markets?: KalshiMarket[];
}

/**
 * Kalshi Market from API
 */
interface KalshiMarket {
  ticker: string;
  event_ticker: string;
  series_ticker?: string;
  market_type: string;
  title: string;
  subtitle?: string;
  yes_sub_title?: string;
  no_sub_title?: string;
  open_time?: string;
  close_time?: string;
  expected_expiration_time?: string;
  latest_expiration_time?: string;
  status: string; // 'active', 'open', 'closed', 'settled', 'finalized'
  yes_bid?: number; // In cents (0-100)
  yes_ask?: number;
  no_bid?: number;
  no_ask?: number;
  last_price?: number;
  previous_yes_bid?: number;
  previous_yes_ask?: number;
  volume?: number;
  volume_24h?: number;
  liquidity?: number;
  open_interest?: number;
  result?: string; // 'yes', 'no', null
  category?: string;
  risk_limit_cents?: number;
  strike_type?: string;
  floor_strike?: number;
  cap_strike?: number;
}

/**
 * Kalshi Price History point
 */
interface KalshiPricePoint {
  ts: number; // timestamp in seconds
  yes_price?: number; // In cents
  no_price?: number;
  yes_bid?: number;
  yes_ask?: number;
  no_bid?: number;
  no_ask?: number;
  volume?: number;
}

// ============================================================================
// Service Implementation
// ============================================================================

/**
 * Service for integrating with Kalshi API
 * Implements Series → Event → Market → Contract hierarchy
 *
 * @see https://docs.kalshi.com/getting_started/quick_start_market_data
 */
@Injectable()
export class KalshiService {
  private readonly logger = new Logger(KalshiService.name);
  private readonly baseUrl: string;
  private readonly cacheMap = new Map<string, { data: unknown; expiry: number }>();
  private readonly CACHE_TTL = 5 * 60 * 1000; // 5 minutes

  constructor(
    private readonly httpService: HttpService,
    private readonly configService: ConfigService
  ) {
    // Use the elections API endpoint for unauthenticated market data access
    this.baseUrl =
      this.configService.get<string>('KALSHI_API_URL') ||
      'https://api.elections.kalshi.com/trade-api/v2';
  }

  // ==========================================================================
  // Series Methods
  // ==========================================================================

  /**
   * Fetch all series from Kalshi
   */
  async fetchSeries(limit = 100, cursor?: string): Promise<TransformedSeries[]> {
    try {
      this.logger.log(`Fetching series from Kalshi (limit: ${limit})`);

      const cacheKey = `series_${limit}_${cursor || 'start'}`;
      const cached = this.getFromCache<TransformedSeries[]>(cacheKey);
      if (cached) {
        this.logger.log('Returning cached series data');
        return cached;
      }

      const params: Record<string, unknown> = { limit };
      if (cursor) params.cursor = cursor;

      const response = await firstValueFrom(
        this.httpService.get(`${this.baseUrl}/series`, {
          params,
          headers: this.getHeaders(),
          timeout: 10000,
        })
      );

      const series = (response.data.series || []) as KalshiSeries[];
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

      const response = await firstValueFrom(
        this.httpService.get(`${this.baseUrl}/series/${ticker}`, {
          headers: this.getHeaders(),
          timeout: 10000,
        })
      );

      const series = response.data.series as KalshiSeries;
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
   * Fetch all active events from Kalshi
   * This is the primary method for syncing data
   */
  async fetchEvents(limit = 100, cursor?: string): Promise<TransformedEvent[]> {
    try {
      this.logger.log(`Fetching events from Kalshi (limit: ${limit})`);

      const cacheKey = `events_${limit}_${cursor || 'start'}`;
      const cached = this.getFromCache<TransformedEvent[]>(cacheKey);
      if (cached) {
        this.logger.log('Returning cached events data');
        return cached;
      }

      const params: Record<string, unknown> = {
        limit,
        status: 'open',
        with_nested_markets: true,
      };
      if (cursor) params.cursor = cursor;

      const response = await firstValueFrom(
        this.httpService.get(`${this.baseUrl}/events`, {
          params,
          headers: this.getHeaders(),
          timeout: 15000,
        })
      );

      const events = (response.data.events || []) as KalshiEvent[];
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
  async fetchEventByTicker(eventTicker: string): Promise<TransformedEvent | null> {
    try {
      this.logger.log(`Fetching event ${eventTicker} from Kalshi`);

      const cacheKey = `event_${eventTicker}`;
      const cached = this.getFromCache<TransformedEvent>(cacheKey);
      if (cached) {
        this.logger.log('Returning cached event data');
        return cached;
      }

      const response = await firstValueFrom(
        this.httpService.get(`${this.baseUrl}/events/${eventTicker}`, {
          params: { with_nested_markets: true },
          headers: this.getHeaders(),
          timeout: 10000,
        })
      );

      const event = response.data.event as KalshiEvent;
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
  async fetchMarkets(limit = 100, cursor?: string): Promise<TransformedMarket[]> {
    try {
      this.logger.log(`Fetching markets from Kalshi (limit: ${limit})`);

      const cacheKey = `markets_${limit}_${cursor || 'start'}`;
      const cached = this.getFromCache<TransformedMarket[]>(cacheKey);
      if (cached) {
        this.logger.log('Returning cached markets data');
        return cached;
      }

      const params: Record<string, unknown> = {
        limit,
        status: 'open',
      };
      if (cursor) params.cursor = cursor;

      const response = await firstValueFrom(
        this.httpService.get(`${this.baseUrl}/markets`, {
          params,
          headers: this.getHeaders(),
          timeout: 10000,
        })
      );

      const markets = (response.data.markets || []) as KalshiMarket[];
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

      const response = await firstValueFrom(
        this.httpService.get(`${this.baseUrl}/markets/${ticker}`, {
          headers: this.getHeaders(),
          timeout: 10000,
        })
      );

      const market = response.data.market as KalshiMarket;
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
  // Price History Methods
  // ==========================================================================

  /**
   * Fetch price history for a specific market
   */
  async fetchPriceHistory(
    ticker: string,
    startTime?: Date,
    endTime?: Date
  ): Promise<TransformedPriceHistory[]> {
    try {
      this.logger.log(`Fetching price history for market ${ticker} from Kalshi`);

      const params: Record<string, number> = {};
      if (startTime) params.start_ts = Math.floor(startTime.getTime() / 1000);
      if (endTime) params.end_ts = Math.floor(endTime.getTime() / 1000);

      const response = await firstValueFrom(
        this.httpService.get(`${this.baseUrl}/markets/${ticker}/history`, {
          params,
          headers: this.getHeaders(),
          timeout: 10000,
        })
      );

      const history = (response.data.history || []) as KalshiPricePoint[];
      const transformed = history.map((point) => this.transformPriceHistory(point));

      this.logger.log(
        `Successfully fetched ${transformed.length} price points for market ${ticker}`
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
   * Transform Kalshi Series to TransformedSeries
   */
  private transformSeries(series: KalshiSeries): TransformedSeries {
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
  private transformEvent(event: KalshiEvent): TransformedEvent | null {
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
      metadata: {},
      markets,
    };
  }

  /**
   * Transform Kalshi Market to TransformedMarket
   */
  private transformMarket(market: KalshiMarket): TransformedMarket | null {
    if (!market.ticker) {
      this.logger.warn(`Skipping market without ticker: ${market.title}`);
      return null;
    }

    // Create TWO contracts: YES and NO
    const contracts = this.transformContracts(market);

    // Determine market status
    let status: 'active' | 'closed' | 'resolved' = 'active';
    if (market.status === 'settled') {
      status = 'resolved';
    } else if (
      market.status === 'closed' ||
      market.status === 'finalized'
    ) {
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
      // Kalshi-specific
      ticker: market.ticker,
      marketType: market.market_type || null,
      // Aggregated data
      totalVolume,
      totalLiquidity,
      tags: [],
      metadata: {
        event_ticker: market.event_ticker,
        series_ticker: market.series_ticker,
        yes_sub_title: market.yes_sub_title,
        no_sub_title: market.no_sub_title,
        risk_limit_cents: market.risk_limit_cents,
        strike_type: market.strike_type,
        floor_strike: market.floor_strike,
        cap_strike: market.cap_strike,
        open_interest: market.open_interest,
        volume_24h: market.volume_24h,
      },
      contracts,
    };
  }

  /**
   * Transform Kalshi market to TWO contracts (YES and NO)
   */
  private transformContracts(market: KalshiMarket): TransformedContract[] {
    const contracts: TransformedContract[] = [];

    // YES Contract
    const yesBid = market.yes_bid != null ? market.yes_bid / 100 : null;
    const yesAsk = market.yes_ask != null ? market.yes_ask / 100 : null;
    const yesPrice =
      yesBid != null && yesAsk != null
        ? (yesBid + yesAsk) / 2
        : market.last_price != null
          ? market.last_price / 100
          : 0;

    contracts.push({
      externalId: `${market.ticker}_yes`,
      platform: 'kalshi',
      name: `${market.title} - Yes`,
      outcome: 'Yes',
      currentPrice: yesPrice.toFixed(4),
      bidPrice: yesBid?.toFixed(4) || null,
      askPrice: yesAsk?.toFixed(4) || null,
      volume: market.volume?.toString() || '0',
      liquidity: market.liquidity?.toString() || '0',
      // Polymarket-specific (null for Kalshi)
      tokenId: null,
      clobTokenId: null,
      // Resolution
      isWinner: market.result === 'yes' ? true : market.result === 'no' ? false : null,
      metadata: {
        sub_title: market.yes_sub_title,
      },
    });

    // NO Contract
    const noBid = market.no_bid != null ? market.no_bid / 100 : null;
    const noAsk = market.no_ask != null ? market.no_ask / 100 : null;
    const noPrice =
      noBid != null && noAsk != null
        ? (noBid + noAsk) / 2
        : yesPrice != null
          ? 1 - yesPrice
          : 0;

    contracts.push({
      externalId: `${market.ticker}_no`,
      platform: 'kalshi',
      name: `${market.title} - No`,
      outcome: 'No',
      currentPrice: noPrice.toFixed(4),
      bidPrice: noBid?.toFixed(4) || null,
      askPrice: noAsk?.toFixed(4) || null,
      volume: market.volume?.toString() || '0',
      liquidity: market.liquidity?.toString() || '0',
      // Polymarket-specific (null for Kalshi)
      tokenId: null,
      clobTokenId: null,
      // Resolution
      isWinner: market.result === 'no' ? true : market.result === 'yes' ? false : null,
      metadata: {
        sub_title: market.no_sub_title,
      },
    });

    return contracts;
  }

  /**
   * Transform Kalshi price history to TransformedPriceHistory
   * Returns price history for YES outcome
   */
  private transformPriceHistory(point: KalshiPricePoint): TransformedPriceHistory {
    // Use yes_price as the primary price
    const price = point.yes_price != null ? point.yes_price / 100 : 0;
    const bidPrice = point.yes_bid != null ? point.yes_bid / 100 : null;
    const askPrice = point.yes_ask != null ? point.yes_ask / 100 : null;

    return {
      timestamp: new Date(point.ts * 1000),
      price: price.toFixed(4),
      bidPrice: bidPrice?.toFixed(4) || null,
      askPrice: askPrice?.toFixed(4) || null,
      volume: point.volume?.toString() || null,
    };
  }

  // ==========================================================================
  // Cache Management
  // ==========================================================================

  /**
   * Get HTTP headers for Kalshi API (unauthenticated)
   */
  private getHeaders(): Record<string, string> {
    return {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    };
  }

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

        if (status === 401 || status === 403) {
          this.logger.error(`Authentication error in ${method}: ${message}`);
        } else if (status === 429) {
          this.logger.warn(`Rate limited by Kalshi API in ${method}`);
        } else if (status === 404) {
          this.logger.warn(`Resource not found in ${method}: ${message}`);
        } else if (status >= 500) {
          this.logger.error(
            `Kalshi API server error in ${method}: ${status} - ${message}`
          );
        } else {
          this.logger.error(
            `Kalshi API error in ${method}: ${status} - ${message}`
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

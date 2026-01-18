import { Injectable, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';
import { AxiosError } from 'axios';

/**
 * Kalshi API response interfaces
 */
interface KalshiEvent {
  event_ticker: string;
  series_ticker: string;
  title: string;
  category: string;
  sub_title?: string;
  mutually_exclusive?: boolean;
  strike_date?: string;
  markets?: KalshiMarket[];
}

interface KalshiMarket {
  ticker: string;
  event_ticker: string;
  market_type: string;
  title: string;
  subtitle?: string;
  yes_sub_title?: string;
  no_sub_title?: string;
  open_time?: string;
  close_time?: string;
  expected_expiration_time?: string;
  latest_expiration_time?: string;
  status: string; // 'active', 'closed', 'settled', etc.
  yes_bid?: number;
  yes_ask?: number;
  no_bid?: number;
  no_ask?: number;
  last_price?: number;
  previous_yes_bid?: number;
  previous_yes_ask?: number;
  volume?: number;
  liquidity?: number;
  result?: string; // 'yes', 'no', null
  category?: string;
}

interface KalshiSeriesHistory {
  ticker: string;
  history: KalshiPricePoint[];
}

interface KalshiPricePoint {
  ts: number; // timestamp in seconds
  yes_price?: number;
  no_price?: number;
  volume?: number;
}

/**
 * Internal data structures (reusing from polymarket.service.ts)
 */
export interface TransformedMarket {
  externalId: string;
  platform: 'kalshi';
  name: string;
  description: string | null;
  category: string | null;
  status: 'active' | 'closed' | 'resolved';
  endDate: Date | null;
  resolutionSource: string | null;
  metadata: Record<string, any>;
  contracts: TransformedContract[];
}

export interface TransformedContract {
  externalId: string;
  name: string;
  outcome: string;
  currentPrice: string;
  volume: string;
  liquidity: string;
  metadata: Record<string, any>;
}

export interface TransformedPriceHistory {
  timestamp: Date;
  price: string;
  volume: string | null;
}

/**
 * Service for integrating with Kalshi API
 */
@Injectable()
export class KalshiService {
  private readonly logger = new Logger(KalshiService.name);
  private readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly cacheMap = new Map<string, { data: any; expiry: number }>();
  private readonly CACHE_TTL = 5 * 60 * 1000; // 5 minutes

  constructor(
    private readonly httpService: HttpService,
    private readonly configService: ConfigService
  ) {
    this.baseUrl = this.configService.get<string>('KALSHI_API_URL') || 'https://api.kalshi.com';
    this.apiKey = this.configService.get<string>('KALSHI_API_KEY');
  }

  /**
   * Fetch all active markets from Kalshi
   */
  async fetchMarkets(limit = 100, cursor?: string): Promise<TransformedMarket[]> {
    try {
      this.logger.log(`Fetching markets from Kalshi (limit: ${limit})`);

      const cacheKey = `markets_${limit}_${cursor || 'start'}`;
      const cached = this.getFromCache(cacheKey);
      if (cached) {
        this.logger.log('Returning cached markets data');
        return cached;
      }

      // Kalshi API endpoint for events (which contain markets)
      const params: any = {
        limit,
        status: 'active',
        with_nested_markets: true,
      };
      if (cursor) params.cursor = cursor;

      const response = await firstValueFrom(
        this.httpService.get(`${this.baseUrl}/trade-api/v2/events`, {
          params,
          headers: this.getHeaders(),
          timeout: 10000,
        })
      );

      const events = response.data.events as KalshiEvent[];
      const transformed: TransformedMarket[] = [];

      // Transform events to markets
      for (const event of events) {
        if (event.markets && event.markets.length > 0) {
          // For events with multiple markets, create a market for the event
          const market = this.transformEventToMarket(event);
          transformed.push(market);
        }
      }

      this.setCache(cacheKey, transformed);
      this.logger.log(`Successfully fetched ${transformed.length} markets from Kalshi`);

      return transformed;
    } catch (error) {
      return this.handleError(error, 'fetchMarkets', []);
    }
  }

  /**
   * Fetch a specific market by ticker from Kalshi
   */
  async fetchMarketById(ticker: string): Promise<TransformedMarket | null> {
    try {
      this.logger.log(`Fetching market ${ticker} from Kalshi`);

      const cacheKey = `market_${ticker}`;
      const cached = this.getFromCache(cacheKey);
      if (cached) {
        this.logger.log('Returning cached market data');
        return cached;
      }

      // Kalshi API endpoint for a specific market
      const response = await firstValueFrom(
        this.httpService.get(`${this.baseUrl}/trade-api/v2/markets/${ticker}`, {
          headers: this.getHeaders(),
          timeout: 10000,
        })
      );

      const market = response.data.market as KalshiMarket;
      const transformed = this.transformKalshiMarketToMarket(market);

      this.setCache(cacheKey, transformed);
      this.logger.log(`Successfully fetched market ${ticker} from Kalshi`);

      return transformed;
    } catch (error) {
      return this.handleError(error, 'fetchMarketById', null);
    }
  }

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

      const params: any = {};
      if (startTime) params.start_ts = Math.floor(startTime.getTime() / 1000);
      if (endTime) params.end_ts = Math.floor(endTime.getTime() / 1000);

      // Kalshi API endpoint for market history
      const response = await firstValueFrom(
        this.httpService.get(`${this.baseUrl}/trade-api/v2/markets/${ticker}/history`, {
          params,
          headers: this.getHeaders(),
          timeout: 10000,
        })
      );

      const history = response.data.history as KalshiPricePoint[];
      const transformed = history.map((point) => this.transformPriceHistory(point));

      this.logger.log(`Successfully fetched ${transformed.length} price points for market ${ticker}`);

      return transformed;
    } catch (error) {
      return this.handleError(error, 'fetchPriceHistory', []);
    }
  }

  /**
   * Transform Kalshi event (with markets) to internal market structure
   */
  private transformEventToMarket(event: KalshiEvent): TransformedMarket {
    const contracts: TransformedContract[] = [];

    // Create contracts from markets
    if (event.markets) {
      for (const market of event.markets) {
        // Calculate current price (midpoint of bid/ask)
        const yesPrice = market.yes_bid && market.yes_ask
          ? ((market.yes_bid + market.yes_ask) / 2) / 100
          : (market.last_price || 0) / 100;

        contracts.push({
          externalId: market.ticker,
          name: market.title,
          outcome: 'YES',
          currentPrice: yesPrice.toString(),
          volume: market.volume?.toString() || '0',
          liquidity: market.liquidity?.toString() || '0',
          metadata: {
            subtitle: market.subtitle,
            yes_sub_title: market.yes_sub_title,
            no_sub_title: market.no_sub_title,
            status: market.status,
            result: market.result,
          },
        });
      }
    }

    // Determine market status based on first market (they should all have similar status)
    let status: 'active' | 'closed' | 'resolved' = 'active';
    if (event.markets && event.markets.length > 0) {
      const firstMarket = event.markets[0];
      if (firstMarket.status === 'settled') {
        status = 'resolved';
      } else if (firstMarket.status === 'closed' || firstMarket.status === 'finalized') {
        status = 'closed';
      }
    }

    // Parse end date from strike date or close time
    let endDate: Date | null = null;
    if (event.strike_date) {
      endDate = new Date(event.strike_date);
    } else if (event.markets && event.markets[0]?.close_time) {
      endDate = new Date(event.markets[0].close_time);
    }

    return {
      externalId: event.event_ticker,
      platform: 'kalshi',
      name: event.title,
      description: event.sub_title || null,
      category: event.category || null,
      status,
      endDate,
      resolutionSource: null,
      metadata: {
        series_ticker: event.series_ticker,
        mutually_exclusive: event.mutually_exclusive,
      },
      contracts,
    };
  }

  /**
   * Transform a single Kalshi market to internal market structure
   */
  private transformKalshiMarketToMarket(market: KalshiMarket): TransformedMarket {
    // Calculate current price (midpoint of bid/ask)
    const yesPrice = market.yes_bid && market.yes_ask
      ? ((market.yes_bid + market.yes_ask) / 2) / 100
      : (market.last_price || 0) / 100;

    const contract: TransformedContract = {
      externalId: market.ticker,
      name: market.title,
      outcome: 'YES',
      currentPrice: yesPrice.toString(),
      volume: market.volume?.toString() || '0',
      liquidity: market.liquidity?.toString() || '0',
      metadata: {
        subtitle: market.subtitle,
        yes_sub_title: market.yes_sub_title,
        no_sub_title: market.no_sub_title,
        status: market.status,
        result: market.result,
      },
    };

    // Determine market status
    let status: 'active' | 'closed' | 'resolved' = 'active';
    if (market.status === 'settled') {
      status = 'resolved';
    } else if (market.status === 'closed' || market.status === 'finalized') {
      status = 'closed';
    }

    // Parse end date
    let endDate: Date | null = null;
    if (market.close_time) {
      endDate = new Date(market.close_time);
    } else if (market.expected_expiration_time) {
      endDate = new Date(market.expected_expiration_time);
    }

    return {
      externalId: market.ticker,
      platform: 'kalshi',
      name: market.title,
      description: market.subtitle || null,
      category: market.category || null,
      status,
      endDate,
      resolutionSource: null,
      metadata: {
        market_type: market.market_type,
        event_ticker: market.event_ticker,
      },
      contracts: [contract],
    };
  }

  /**
   * Transform Kalshi price history to internal structure
   */
  private transformPriceHistory(point: KalshiPricePoint): TransformedPriceHistory {
    // Use yes_price as the primary price, or calculate average if both exist
    const price = point.yes_price
      ? point.yes_price / 100
      : point.no_price
        ? (100 - point.no_price) / 100
        : 0;

    return {
      timestamp: new Date(point.ts * 1000), // Convert seconds to milliseconds
      price: price.toString(),
      volume: point.volume ? point.volume.toString() : null,
    };
  }

  /**
   * Get HTTP headers for Kalshi API
   */
  private getHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };

    if (this.apiKey) {
      headers['Authorization'] = `Bearer ${this.apiKey}`;
    }

    return headers;
  }

  /**
   * Get data from cache if not expired
   */
  private getFromCache(key: string): any | null {
    const cached = this.cacheMap.get(key);
    if (cached && cached.expiry > Date.now()) {
      return cached.data;
    }
    if (cached) {
      this.cacheMap.delete(key);
    }
    return null;
  }

  /**
   * Set data in cache with TTL
   */
  private setCache(key: string, data: any): void {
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

  /**
   * Handle API errors with proper logging
   */
  private handleError<T>(error: any, method: string, defaultValue?: T): T {
    if (error instanceof AxiosError) {
      if (error.response) {
        // HTTP error response
        const status = error.response.status;
        const message = error.response.data?.message || error.message;

        if (status === 401 || status === 403) {
          this.logger.error(`Authentication error in ${method}: ${message}`);
        } else if (status === 429) {
          this.logger.warn(`Rate limited by Kalshi API in ${method}`);
        } else if (status === 404) {
          this.logger.warn(`Resource not found in ${method}: ${message}`);
        } else if (status >= 500) {
          this.logger.error(`Kalshi API server error in ${method}: ${status} - ${message}`);
        } else {
          this.logger.error(`Kalshi API error in ${method}: ${status} - ${message}`);
        }
      } else if (error.request) {
        // Network error
        this.logger.error(`Network error in ${method}: ${error.message}`);
      } else {
        this.logger.error(`Error in ${method}: ${error.message}`);
      }
    } else {
      this.logger.error(`Unexpected error in ${method}:`, error);
    }

    if (defaultValue !== undefined) {
      return defaultValue;
    }
    throw error;
  }
}

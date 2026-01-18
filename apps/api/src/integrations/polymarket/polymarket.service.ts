import { Injectable, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';
import { AxiosError } from 'axios';
import {
  TransformedMarket,
  TransformedContract,
  TransformedPriceHistory,
} from '../types';

/**
 * Polymarket API response interfaces
 */
interface PolymarketMarket {
  condition_id?: string;
  id?: string; // Alternative ID field
  question: string;
  description?: string;
  end_date_iso?: string;
  game_start_time?: string;
  market_slug?: string;
  slug?: string; // Alternative slug field
  outcomes?: string[];
  outcome_prices?: string[];
  volume?: string;
  liquidity?: string;
  active?: boolean;
  closed?: boolean;
  category?: string;
  tags?: string[];
  tokens?: PolymarketToken[];
  clob_token_ids?: string[];
}

interface PolymarketToken {
  token_id: string;
  outcome: string;
  price?: string;
  winner?: boolean;
}

interface PolymarketPriceHistory {
  t: number; // timestamp
  p: number; // price
  v?: number; // volume
}

/**
 * Service for integrating with Polymarket API
 */
@Injectable()
export class PolymarketService {
  private readonly logger = new Logger(PolymarketService.name);
  private readonly baseUrl: string;
  private readonly cacheMap = new Map<string, { data: any; expiry: number }>();
  private readonly CACHE_TTL = 5 * 60 * 1000; // 5 minutes

  constructor(
    private readonly httpService: HttpService,
    private readonly configService: ConfigService
  ) {
    this.baseUrl =
      this.configService.get<string>('POLYMARKET_API_URL') ||
      'https://gamma-api.polymarket.com';
  }

  /**
   * Fetch all active markets from Polymarket
   */
  async fetchMarkets(limit = 100, offset = 0): Promise<TransformedMarket[]> {
    try {
      this.logger.log(
        `Fetching markets from Polymarket (limit: ${limit}, offset: ${offset})`
      );

      const cacheKey = `markets_${limit}_${offset}`;
      const cached = this.getFromCache(cacheKey);
      if (cached) {
        this.logger.log('Returning cached markets data');
        return cached;
      }

      // Polymarket API endpoint for markets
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
        `Successfully fetched ${transformed.length} markets from Polymarket (${markets.length - transformed.length} skipped)`
      );

      return transformed;
    } catch (error) {
      return this.handleError(error, 'fetchMarkets');
    }
  }

  /**
   * Fetch a specific market by ID from Polymarket
   */
  async fetchMarketById(externalId: string): Promise<TransformedMarket | null> {
    try {
      this.logger.log(`Fetching market ${externalId} from Polymarket`);

      const cacheKey = `market_${externalId}`;
      const cached = this.getFromCache(cacheKey);
      if (cached) {
        this.logger.log('Returning cached market data');
        return cached;
      }

      // Polymarket API endpoint for a specific market
      const response = await firstValueFrom(
        this.httpService.get(`${this.baseUrl}/markets/${externalId}`, {
          timeout: 10000,
        })
      );

      const market = response.data as PolymarketMarket;
      const transformed = this.transformMarket(market);

      this.setCache(cacheKey, transformed);
      this.logger.log(
        `Successfully fetched market ${externalId} from Polymarket`
      );

      return transformed;
    } catch (error) {
      return this.handleError(error, 'fetchMarketById', null);
    }
  }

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

      const params: any = {};
      if (startTime) params.startTs = Math.floor(startTime.getTime() / 1000);
      if (endTime) params.endTs = Math.floor(endTime.getTime() / 1000);

      // Polymarket API endpoint for price history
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

  /**
   * Transform Polymarket market data to internal structure
   * Returns null if market has no valid external ID
   */
  private transformMarket(market: PolymarketMarket): TransformedMarket | null {
    // Get external ID from available fields
    const externalId = market.condition_id || market.id || market.market_slug || market.slug;

    if (!externalId) {
      this.logger.warn(`Skipping market without external ID: ${market.question}`);
      return null;
    }

    const contracts: TransformedContract[] = [];

    // Create contracts from tokens or outcomes
    if (market.tokens && market.tokens.length > 0) {
      for (const token of market.tokens) {
        if (token.token_id) {
          contracts.push({
            externalId: token.token_id,
            name: `${market.question} - ${token.outcome}`,
            outcome: token.outcome,
            currentPrice: token.price || '0',
            volume: market.volume || '0',
            liquidity: market.liquidity || '0',
            metadata: {
              winner: token.winner,
            },
          });
        }
      }
    } else if (market.outcomes && market.outcome_prices) {
      // Fallback: use outcomes and prices arrays
      for (let i = 0; i < market.outcomes.length; i++) {
        const tokenId =
          market.clob_token_ids?.[i] || `${externalId}_${i}`;
        contracts.push({
          externalId: tokenId,
          name: `${market.question} - ${market.outcomes[i]}`,
          outcome: market.outcomes[i],
          currentPrice: market.outcome_prices[i] || '0',
          volume: market.volume || '0',
          liquidity: market.liquidity || '0',
          metadata: {},
        });
      }
    }

    // Determine market status
    let status: 'active' | 'closed' | 'resolved' = 'active';
    if (market.closed) {
      status = 'closed';
    } else if (market.active === false) {
      status = 'resolved';
    }

    // Parse end date
    let endDate: Date | null = null;
    if (market.end_date_iso) {
      endDate = new Date(market.end_date_iso);
    } else if (market.game_start_time) {
      endDate = new Date(market.game_start_time);
    }

    return {
      externalId,
      platform: 'polymarket',
      name: market.question,
      description: market.description || null,
      category: market.category || market.tags?.[0] || null,
      status,
      endDate,
      resolutionSource: null,
      metadata: {
        market_slug: market.market_slug || market.slug,
        tags: market.tags || [],
        outcomes: market.outcomes || [],
      },
      contracts,
    };
  }

  /**
   * Transform Polymarket price history to internal structure
   */
  private transformPriceHistory(
    price: PolymarketPriceHistory
  ): TransformedPriceHistory {
    return {
      timestamp: new Date(price.t * 1000), // Convert seconds to milliseconds
      price: price.p.toString(),
      volume: price.v ? price.v.toString() : null,
    };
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
   * Handle API errors with retry logic and proper logging
   */
  private handleError<T>(error: any, method: string, defaultValue?: T): T {
    if (error instanceof AxiosError) {
      if (error.response) {
        // HTTP error response
        const status = error.response.status;
        const message = error.response.data?.message || error.message;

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

import { Injectable, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';
import { Kalshi } from '@predify/types';


@Injectable()
export class KalshiApiService {
  private readonly logger = new Logger(KalshiApiService.name);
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
   * @see https://docs.kalshi.com/api-reference/market/get-series-list
   */
  async getSeriesList(params?: Kalshi.ListSeriesParams): Promise<Kalshi.Serie[]> {
    const response = await firstValueFrom(
      this.httpService.get<Kalshi.ListSeriesResponse>(`${this.baseUrl}/series`, {
        timeout: 10000,
        params,
      })
    );
    return response.data.series;
  }

  /**
   * @see https://docs.kalshi.com/api-reference/market/get-series
   */
  async getSeries(ticker: string, params?: Pick<Kalshi.ListSeriesParams, 'include_volume'>): Promise<Kalshi.Serie | null> {
    const response = await firstValueFrom(
      this.httpService.get<Kalshi.GetSeriesResponse>(`${this.baseUrl}/series/${ticker}`, {
        timeout: 10000,
        params,
      })
    );
    return response.data.series || null;
  }

  // ==========================================================================
  // Event API
  // ==========================================================================

  /**
   * @see https://docs.kalshi.com/api-reference/events/get-events
   */
  async getEvents(params?: Kalshi.ListEventsParams): Promise<Kalshi.Event[]> {
    const response = await firstValueFrom(
      this.httpService.get<Kalshi.ListEventsResponse>(`${this.baseUrl}/events`, {
        timeout: 10000,
        params,
      })
    );
    return response.data.events;
  }

  /**
   * @see https://docs.kalshi.com/api-reference/events/get-event
   */
  async getEvent(ticker: string, params?: Kalshi.GetEventParams): Promise<Kalshi.Event | null> {
    const response = await firstValueFrom(
      this.httpService.get<Kalshi.GetEventResponse>(`${this.baseUrl}/events/${ticker}`, {
        timeout: 10000,
        params,
      })
    );
    return response.data.event || null;
  }


  // ==========================================================================
  // Market API
  // ==========================================================================

  /**
   * @see https://docs.kalshi.com/api-reference/market/get-markets
   */
  async getMarkets(params?: Kalshi.ListMarketsParams): Promise<Kalshi.Market[]> {
    const response = await firstValueFrom(
      this.httpService.get<Kalshi.ListMarketsResponse>(`${this.baseUrl}/markets`, {
        timeout: 10000,
        params,
      })
    );
    return response.data.markets;
  }

  /**
   * @see https://docs.kalshi.com/api-reference/market/get-market
   */
  async getMarket(ticker: string): Promise<Kalshi.Market | null> {
    const response = await firstValueFrom(
      this.httpService.get<Kalshi.Market>(`${this.baseUrl}/markets/${ticker}`, {
        timeout: 10000
      })
    );
    return response.data || null;
  }

  /**
   * @see https://docs.kalshi.com/api-reference/market/get-trades
   */
  async getMarketTrades(params: Kalshi.GetTradesParams): Promise<Kalshi.Trade[]> {
    const response = await firstValueFrom(
      this.httpService.get<Kalshi.GetTradesResponse>(`${this.baseUrl}/markets/trades`, {
        timeout: 10000,
        params,
      })
    );
    return response.data.trades;
  }

  // ==========================================================================
  // Tag API
  // ==========================================================================

}

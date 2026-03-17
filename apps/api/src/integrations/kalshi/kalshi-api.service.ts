import { Injectable } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';
import { Kalshi } from '@predify/types';


@Injectable()
export class KalshiApiService {
  private readonly baseUrl: string;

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
   * Fetch a single page of events returning the full response including cursor.
   * Use this for paginated full-sync; use getEvents() for simple single-page reads.
   * @see https://docs.kalshi.com/api-reference/events/get-events
   */
  async getEventsPage(params?: Kalshi.ListEventsParams): Promise<Kalshi.ListEventsResponse> {
    const response = await firstValueFrom(
      this.httpService.get<Kalshi.ListEventsResponse>(`${this.baseUrl}/events`, {
        timeout: 10000,
        params,
      })
    );
    return response.data;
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

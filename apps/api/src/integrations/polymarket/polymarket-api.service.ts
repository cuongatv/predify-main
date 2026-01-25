import { Injectable, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';
import { Polymarket } from '@predify/types';

@Injectable()
export class PolymarketApiService {
  private readonly logger = new Logger(PolymarketApiService.name);
  private readonly baseUrl: string;
  private readonly requestTimeout = 10000; // 10 seconds

  constructor(
    private readonly httpService: HttpService,
    private readonly configService: ConfigService
  ) {
    this.baseUrl =
      this.configService.get<string>('POLYMARKET_API_URL') ||
      'https://gamma-api.polymarket.com';
  }

  // ==========================================================================
  // Search Api
  // ==========================================================================

  /**
   * @see https://docs.polymarket.com/api-reference/search/search-markets-events-and-profiles
   */
  async searchMarketsEventsAndProfiles(params: Polymarket.SearchParams): Promise<Polymarket.SearchResult> {
    const response = await firstValueFrom(
      this.httpService.get<Polymarket.SearchResult>(`${this.baseUrl}/search`, {
        timeout: this.requestTimeout,
        params,
      })
    );
    return response.data;
  }

  // ==========================================================================
  // Serie Api
  // ==========================================================================

  /**
   * @see https://docs.polymarket.com/api-reference/series/list-series
   */
  async listSeries(params?: Polymarket.ListSeriesParams): Promise<Polymarket.Serie[]> {
    const response = await firstValueFrom(
      this.httpService.get<Polymarket.Serie[]>(`${this.baseUrl}/series`, {
        timeout: this.requestTimeout,
        params,
      })
    );
    return response.data;
  }

  /**
   * @see https://docs.polymarket.com/api-reference/series/get-series-by-id
   */
  async getSeriesById(seriesId: string): Promise<Polymarket.Serie> {
    const response = await firstValueFrom(
      this.httpService.get<Polymarket.Serie>(`${this.baseUrl}/series/${seriesId}`, {
        timeout: this.requestTimeout,
      })
    );
    return response.data;
  }

  // ==========================================================================
  // Event Api
  // ==========================================================================

  /**
   * @see https://docs.polymarket.com/api-reference/events/list-events
   */
  async listEvents(params?: Polymarket.ListEventsParams): Promise<Polymarket.Event[]> {
    const response = await firstValueFrom(
      this.httpService.get<Polymarket.Event[]>(`${this.baseUrl}/events`, {
        timeout: this.requestTimeout,
        params,
      })
    );
    return response.data;
  }

  /**
   * @see https://docs.polymarket.com/api-reference/events/get-event-by-id
   */
  async getEventById(eventId: string): Promise<Polymarket.Event> {
    const response = await firstValueFrom(
      this.httpService.get<Polymarket.Event>(`${this.baseUrl}/events/${eventId}`, {
        timeout: this.requestTimeout,
      })
    );
    return response.data;
  }

  /**
   * @see https://docs.polymarket.com/api-reference/events/get-event-tags
   */
  async getEventTags(eventId: string): Promise<Polymarket.Tag[]> {
    const response = await firstValueFrom(
      this.httpService.get<Polymarket.Tag[]>(`${this.baseUrl}/events/${eventId}/tags`, {
        timeout: this.requestTimeout,
      })
    );
    return response.data;
  }

  /**
   * @see https://docs.polymarket.com/api-reference/events/get-event-by-slug
   */
  async getEventBySlug(slug: string): Promise<Polymarket.Event> {
    const response = await firstValueFrom(
      this.httpService.get<Polymarket.Event>(`${this.baseUrl}/events/slug/${slug}`, {
        timeout: this.requestTimeout,
      })
    );
    return response.data;
  }

  // ==========================================================================
  // Market Api
  // ==========================================================================

  /**
   * @see https://docs.polymarket.com/api-reference/markets/list-markets
   */
  async listMarkets(params?: Polymarket.ListMarketsParams): Promise<Polymarket.Market[]> {
    const response = await firstValueFrom(
      this.httpService.get<Polymarket.Market[]>(`${this.baseUrl}/markets`, {
        timeout: this.requestTimeout,
        params,
      })
    );
    return response.data;
  }

  /**
   * @see https://docs.polymarket.com/api-reference/markets/get-market-by-id
   */
  async getMarketById(marketId: string): Promise<Polymarket.Market> {
    const response = await firstValueFrom(
      this.httpService.get<Polymarket.Market>(`${this.baseUrl}/markets/${marketId}`, {
        timeout: this.requestTimeout,
      })
    );
    return response.data;
  }

  /**
   * @see https://docs.polymarket.com/api-reference/markets/get-market-tags-by-id
   */
  async getMarketTags(marketId: string): Promise<Polymarket.Tag[]> {
    const response = await firstValueFrom(
      this.httpService.get<Polymarket.Tag[]>(`${this.baseUrl}/markets/${marketId}/tags`, {
        timeout: this.requestTimeout,
      })
    );
    return response.data;
  }

  /**
   * @see https://docs.polymarket.com/api-reference/markets/get-market-by-slug
   */
  async getMarketBySlug(slug: string): Promise<Polymarket.Market> {
    const response = await firstValueFrom(
      this.httpService.get<Polymarket.Market>(`${this.baseUrl}/markets/slug/${slug}`, {
        timeout: this.requestTimeout,
      })
    );
    return response.data;
  }

  // ==========================================================================
  // Tag Api
  // ==========================================================================

  /**
   * @see https://docs.polymarket.com/api-reference/tags/list-tags
   */
  async listTags(): Promise<Polymarket.Tag[]> {
    const response = await firstValueFrom(
      this.httpService.get<Polymarket.Tag[]>(`${this.baseUrl}/tags`, {
        timeout: this.requestTimeout,
      })
    );
    return response.data;
  }

  /**
   * @see https://docs.polymarket.com/api-reference/tags/get-tag-by-id
   */
  async getTagById(tagId: string): Promise<Polymarket.Tag> {
    const response = await firstValueFrom(
      this.httpService.get<Polymarket.Tag>(`${this.baseUrl}/tags/${tagId}`, {
        timeout: this.requestTimeout,
      })
    );
    return response.data;
  }

  /**
   * @see https://docs.polymarket.com/api-reference/tags/get-tag-by-slug
   */
  async getTagBySlug(slug: string): Promise<Polymarket.Tag> {
    const response = await firstValueFrom(
      this.httpService.get<Polymarket.Tag>(`${this.baseUrl}/tags/slug/${slug}`, {
        timeout: this.requestTimeout,
      })
    );
    return response.data;
  }

  /**
   * @see https://docs.polymarket.com/api-reference/tags/get-related-tags-relationships-by-tag-id
   */
  async getRelatedTags(tagId: string): Promise<Polymarket.RelatedTags[]> {
    const response = await firstValueFrom(
      this.httpService.get<Polymarket.RelatedTags[]>(
        `${this.baseUrl}/tags/${tagId}/related-tags`,
        {
          timeout: this.requestTimeout,
        }
      )
    );
    return response.data;
  }

  /**
   * @see https://docs.polymarket.com/api-reference/tags/get-related-tags-relationships-by-tag-slug
   */
  async getRelatedTagsBySlug(slug: string): Promise<Polymarket.RelatedTags[]> {
    const response = await firstValueFrom(
      this.httpService.get<Polymarket.RelatedTags[]>(
        `${this.baseUrl}/tags/slug/${slug}/related-tags`,
        {
          timeout: this.requestTimeout,
        }
      )
    );
    return response.data;
  }

  /**
   * @see https://docs.polymarket.com/api-reference/tags/get-tags-related-to-a-tag-id
   */
  async getTagsRelatedToTag(tagId: string): Promise<Polymarket.Tag[]> {
    const response = await firstValueFrom(
      this.httpService.get<Polymarket.Tag[]>(
        `${this.baseUrl}/tags/${tagId}/related-tags/tags`,
        {
          timeout: this.requestTimeout,
        }
      )
    );
    return response.data;
  }

  /**
   * @see https://docs.polymarket.com/api-reference/tags/get-tags-related-to-a-tag-slug
   */
  async getTagsRelatedToTagBySlug(slug: string): Promise<Polymarket.Tag[]> {
    const response = await firstValueFrom(
      this.httpService.get<Polymarket.Tag[]>(
        `${this.baseUrl}/tags/slug/${slug}/related-tags/tags`,
        {
          timeout: this.requestTimeout,
        }
      )
    );
    return response.data;
  }

  // ==========================================================================
  // Profile Api
  // ==========================================================================

  /**
   * @see https://docs.polymarket.com/api-reference/profiles/get-public-profile-by-wallet-address
   */
  async getProfileByWalletAddress(
    walletAddress: string
  ): Promise<Polymarket.Profile> {
    const response = await firstValueFrom(
      this.httpService.get<Polymarket.Profile>(
        `${this.baseUrl}/public-profile`,
        {
          timeout: this.requestTimeout,
          params: { address: walletAddress }
        }
      )
    );
    return response.data;
  }
}

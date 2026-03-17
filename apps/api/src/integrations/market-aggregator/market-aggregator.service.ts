import { Injectable, Logger, Optional } from '@nestjs/common';
import { PolymarketService } from '../polymarket/polymarket.service';
import { KalshiService } from '../kalshi/kalshi.service';
import { EventMatcherService } from '../event-matcher/event-matcher.service';
import { MarketStoreService } from './market-store.service';
import { TransformedEvent } from '../types';

/**
 * Service to aggregate market data from multiple platforms.
 * In Phase 2, bulk sync is handled by BullMQ processors (PolymarketSyncProcessor, KalshiSyncProcessor).
 * This service handles per-event sync only (used by the trigger/event endpoint).
 */
@Injectable()
export class MarketAggregatorService {
  private readonly logger = new Logger(MarketAggregatorService.name);

  constructor(
    private readonly polymarketService: PolymarketService,
    private readonly kalshiService: KalshiService,
    private readonly marketStore: MarketStoreService,
    @Optional() private readonly eventMatcherService?: EventMatcherService,
  ) {}

  // ==========================================================================
  // Per-event Sync (used by SyncController trigger/event endpoint)
  // ==========================================================================

  /**
   * Sync a specific event by platform and external ID.
   * Fetches from the platform API and upserts into the database.
   */
  async syncEvent(
    platform: 'polymarket' | 'kalshi',
    externalId: string,
  ): Promise<{ markets: number } | null> {
    this.logger.log(`Syncing event ${externalId} from ${platform}`);

    try {
      let event: TransformedEvent | null = null;

      if (platform === 'polymarket') {
        event = await this.polymarketService.fetchEventById(externalId);
      } else if (platform === 'kalshi') {
        event = await this.kalshiService.fetchEventByTicker(externalId);
      }

      if (!event) {
        this.logger.warn(`Event ${externalId} not found on ${platform}`);
        return null;
      }

      const result = await this.marketStore.upsertEvent(event);
      this.logger.log(
        `Successfully synced event ${externalId} from ${platform}: ${result.marketsCount} markets`,
      );
      return { markets: result.marketsCount };
    } catch (error) {
      this.logger.error(
        `Error syncing event ${externalId} from ${platform}:`,
        error,
      );
      throw error;
    }
  }
}

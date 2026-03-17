import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { PolymarketService } from '../integrations/polymarket/polymarket.service';
import { MarketStoreService } from '../integrations/market-aggregator/market-store.service';

/*
 * PolymarketSyncProcessor
 * Queue: sync-polymarket
 *
 * Sync flow:
 *   BullMQ dequeue
 *     └── PolymarketService.fetchEvents(100)
 *           └── MarketStoreService.upsertEvent() per event
 *                 └── upsert events + markets rows via onConflictDoUpdate
 *
 * Retry: 3× exponential backoff (configured on job by SyncSchedulerService)
 * Timeout: 60s (configured via BullMQ worker options)
 */
@Processor('sync-polymarket', { concurrency: 1 })
export class PolymarketSyncProcessor extends WorkerHost {
  private readonly logger = new Logger(PolymarketSyncProcessor.name);

  constructor(
    private readonly polymarketService: PolymarketService,
    private readonly marketStore: MarketStoreService,
  ) {
    super();
  }

  async process(job: Job): Promise<{ events: number; markets: number }> {
    this.logger.log(`Processing job ${job.id}: sync:polymarket`);

    let eventsCount = 0;
    let marketsCount = 0;

    try {
      const events = await this.polymarketService.fetchEvents(100);
      this.logger.log(`Fetched ${events.length} events from Polymarket`);

      for (const event of events) {
        try {
          const result = await this.marketStore.upsertEvent(event);
          eventsCount++;
          marketsCount += result.marketsCount;
        } catch (error) {
          this.logger.error(`Error storing Polymarket event ${event.externalId}:`, error);
          // Continue processing other events — don't fail the whole job for one event
        }
      }

      this.logger.log(`Polymarket sync complete: ${eventsCount} events, ${marketsCount} markets`);
      return { events: eventsCount, markets: marketsCount };
    } catch (error) {
      this.logger.error('Polymarket sync failed:', error);
      throw error; // Re-throw so BullMQ retries
    }
  }
}

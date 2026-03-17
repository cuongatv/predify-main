import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { KalshiService } from '../integrations/kalshi/kalshi.service';
import { MarketStoreService } from '../integrations/market-aggregator/market-store.service';

/*
 * KalshiSyncProcessor
 * Queue: sync-kalshi
 *
 * Sync flow:
 *   BullMQ dequeue
 *     ├── KalshiService.fetchSeries() → MarketStoreService.upsertSeries() per series
 *     └── KalshiService.fetchEvents() → MarketStoreService.upsertEvent() per event
 *
 * Retry: 3× exponential backoff
 * Timeout: 60s
 */
@Processor('sync-kalshi', { concurrency: 1 })
export class KalshiSyncProcessor extends WorkerHost {
  private readonly logger = new Logger(KalshiSyncProcessor.name);

  constructor(
    private readonly kalshiService: KalshiService,
    private readonly marketStore: MarketStoreService,
  ) {
    super();
  }

  async process(job: Job): Promise<{ series: number; events: number; markets: number }> {
    this.logger.log(`Processing job ${job.id}: sync:kalshi`);

    let seriesCount = 0;
    let eventsCount = 0;
    let marketsCount = 0;

    try {
      // Step 1: Upsert series
      const seriesList = await this.kalshiService.fetchSeries();
      for (const series of seriesList) {
        try {
          await this.marketStore.upsertSeries(series);
          seriesCount++;
        } catch (error) {
          this.logger.error(`Error storing Kalshi series ${series.ticker}:`, error);
        }
      }

      // Step 2: Upsert events + markets
      const events = await this.kalshiService.fetchEvents();
      for (const event of events) {
        try {
          const result = await this.marketStore.upsertEvent(event);
          eventsCount++;
          marketsCount += result.marketsCount;
        } catch (error) {
          this.logger.error(`Error storing Kalshi event ${event.externalId}:`, error);
        }
      }

      this.logger.log(`Kalshi sync complete: ${seriesCount} series, ${eventsCount} events, ${marketsCount} markets`);
      return { series: seriesCount, events: eventsCount, markets: marketsCount };
    } catch (error) {
      this.logger.error('Kalshi sync failed:', error);
      throw error;
    }
  }
}

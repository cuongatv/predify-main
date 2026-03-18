import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { PolymarketService } from '../integrations/polymarket/polymarket.service';
import { MarketStoreService } from '../integrations/market-aggregator/market-store.service';
import { UPSERT_CONCURRENCY, WORKER_LOCK_DURATION_MS } from './sync.constants';

/*
 * PolymarketSyncProcessor
 * Queue: sync-polymarket
 *
 * Sync flow (streaming — each page upserted before next page is fetched):
 *
 *   BullMQ dequeue
 *     └── polymarketService.fetchAllEvents()   ← async generator, offset pagination
 *           yields page[0] (≤300 events)
 *             └── upsertEvent() × UPSERT_CONCURRENCY (Promise.allSettled chunks)
 *           yields page[1]
 *             └── upsertEvent() × UPSERT_CONCURRENCY
 *           ... until last page (< 300 events) or MAX_PAGES=4 (~1,200 events top by volume)
 *
 * Retry: 3× exponential backoff (configured on job by SyncSchedulerService)
 * Concurrency: 1 worker, UPSERT_CONCURRENCY=10 events in parallel per chunk
 */
@Processor('sync-polymarket', { concurrency: 1, lockDuration: WORKER_LOCK_DURATION_MS })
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
    let pageIndex = 0;

    try {
      for await (const page of this.polymarketService.fetchAllEvents()) {
        this.logger.log(`Page ${++pageIndex}: processing ${page.length} events`);

        // Upsert events in concurrent chunks to avoid overwhelming the DB
        for (let i = 0; i < page.length; i += UPSERT_CONCURRENCY) {
          const chunk = page.slice(i, i + UPSERT_CONCURRENCY);
          const results = await Promise.allSettled(
            chunk.map((event) => this.marketStore.upsertEvent(event)),
          );

          for (let j = 0; j < results.length; j++) {
            const result = results[j];
            if (result.status === 'fulfilled') {
              eventsCount++;
              marketsCount += result.value.marketsCount;
            } else {
              this.logger.error(
                `Error storing Polymarket event ${chunk[j].externalId}:`,
                result.reason,
              );
            }
          }
        }
      }

      this.logger.log(
        `Polymarket sync complete: ${eventsCount} events, ${marketsCount} markets (${pageIndex} pages)`,
      );
      return { events: eventsCount, markets: marketsCount };
    } catch (error) {
      this.logger.error('Polymarket sync failed:', error);
      throw error; // Re-throw so BullMQ retries
    }
  }
}

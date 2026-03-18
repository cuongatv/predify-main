import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { KalshiService } from '../integrations/kalshi/kalshi.service';
import { MarketStoreService } from '../integrations/market-aggregator/market-store.service';
import { UPSERT_CONCURRENCY, WORKER_LOCK_DURATION_MS } from './sync.constants';

/*
 * KalshiSyncProcessor
 * Queue: sync-kalshi
 *
 * Sync flow (streaming — each page upserted before next page is fetched):
 *
 *   BullMQ dequeue
 *     ├── kalshiService.fetchSeries()
 *     │     └── upsertSeries() per series (sequential — small list)
 *     │
 *     └── kalshiService.fetchAllEvents()  ← async generator, cursor pagination
 *           yields page[0] (≤200 events)
 *             └── upsertEvent() × UPSERT_CONCURRENCY (Promise.allSettled chunks)
 *           yields page[1] (cursor from page[0])
 *             └── upsertEvent() × UPSERT_CONCURRENCY
 *           ... until cursor='' (last page) or MAX_PAGES=5 (~1,000 events)
 *
 * Retry: 3× exponential backoff
 * Concurrency: 1 worker, UPSERT_CONCURRENCY=10 events in parallel per chunk
 */
@Processor('sync-kalshi', { concurrency: 1, lockDuration: WORKER_LOCK_DURATION_MS })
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
    let pageIndex = 0;

    try {
      // Step 1: Upsert series (Kalshi-specific hierarchy, small list, sequential is fine)
      const seriesList = await this.kalshiService.fetchSeries();
      for (const series of seriesList) {
        try {
          await this.marketStore.upsertSeries(series);
          seriesCount++;
        } catch (error) {
          this.logger.error(`Error storing Kalshi series ${series.ticker}:`, error);
        }
      }

      // Step 2: Upsert events + markets via streaming pagination
      for await (const page of this.kalshiService.fetchAllEvents()) {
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
                `Error storing Kalshi event ${chunk[j].externalId}:`,
                result.reason,
              );
            }
          }
        }
      }

      this.logger.log(
        `Kalshi sync complete: ${seriesCount} series, ${eventsCount} events, ${marketsCount} markets (${pageIndex} pages)`,
      );
      return { series: seriesCount, events: eventsCount, markets: marketsCount };
    } catch (error) {
      this.logger.error('Kalshi sync failed:', error);
      throw error;
    }
  }
}

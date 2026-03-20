import { Module, DynamicModule } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { PolymarketModule } from '../integrations/polymarket/polymarket.module';
import { KalshiModule } from '../integrations/kalshi/kalshi.module';
import { MarketAggregatorModule } from '../integrations/market-aggregator/market-aggregator.module';
import { EventMatcherModule } from '../integrations/event-matcher/event-matcher.module';
import { SyncSchedulerService } from './sync-scheduler.service';
import { PolymarketSyncProcessor } from './polymarket-sync.processor';
import { KalshiSyncProcessor } from './kalshi-sync.processor';
import { MaintenanceProcessor } from './maintenance.processor';
import { EventScoringProcessor } from './event-scoring.processor';

/*
 * SyncModule — dynamic module controlled by PROCESS_TYPE env var.
 *
 *   PROCESS_TYPE  │ HTTP │ Cron │ Workers │ Use Case
 *   ──────────────┼──────┼──────┼─────────┼──────────────────
 *   api           │  ✓   │  ✗   │    ✗    │ Stateless HTTP server
 *   cron          │  ✗   │  ✓   │    ✗    │ Cron → enqueue jobs
 *   worker        │  ✗   │  ✗   │    ✓    │ Job consumers (CPU)
 *   all (default) │  ✓   │  ✓   │    ✓    │ Local dev
 *
 * Production (3 processes, same build):
 *   PROCESS_TYPE=api    node dist/main.js   # HTTP server, port 3333
 *   PROCESS_TYPE=cron   node dist/main.js   # Cron scheduler, no HTTP
 *   PROCESS_TYPE=worker node dist/main.js   # BullMQ workers, no HTTP
 *
 * All processes connect to the same Redis and Postgres.
 */
@Module({})
export class SyncModule {
  static register(): DynamicModule {
    const processType = process.env.PROCESS_TYPE || 'all';
    const enableScheduler = processType === 'cron' || processType === 'all';
    const enableWorkers = processType === 'worker' || processType === 'all';

    const imports: any[] = [
      BullModule.registerQueue(
        { name: 'sync-polymarket' },
        { name: 'sync-kalshi' },
        { name: 'event-maintenance' },
        { name: 'event-scoring' },
      ),
    ];

    // Processors need integration modules for their dependencies
    if (enableWorkers) {
      imports.push(
        PolymarketModule,
        KalshiModule,
        MarketAggregatorModule,
        EventMatcherModule,
      );
    }

    const providers: any[] = [];
    if (enableScheduler) {
      providers.push(SyncSchedulerService);
    }
    if (enableWorkers) {
      providers.push(
        PolymarketSyncProcessor,
        KalshiSyncProcessor,
        MaintenanceProcessor,
        EventScoringProcessor,
      );
    }

    return {
      module: SyncModule,
      imports,
      providers,
      exports: enableScheduler ? [SyncSchedulerService] : [],
    };
  }
}

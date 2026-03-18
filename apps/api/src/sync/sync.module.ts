import { Module } from '@nestjs/common';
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

@Module({
  imports: [
    BullModule.registerQueue(
      { name: 'sync-polymarket' },
      { name: 'sync-kalshi' },
      { name: 'event-maintenance' },
      { name: 'event-scoring' },
    ),
    PolymarketModule,
    KalshiModule,
    MarketAggregatorModule,
    EventMatcherModule,
  ],
  providers: [
    SyncSchedulerService,
    PolymarketSyncProcessor,
    KalshiSyncProcessor,
    MaintenanceProcessor,
    EventScoringProcessor,
  ],
  exports: [SyncSchedulerService],
})
export class SyncModule {}

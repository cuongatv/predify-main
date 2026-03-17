import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { PolymarketModule } from '../integrations/polymarket/polymarket.module';
import { KalshiModule } from '../integrations/kalshi/kalshi.module';
import { MarketAggregatorModule } from '../integrations/market-aggregator/market-aggregator.module';
import { SyncSchedulerService } from './sync-scheduler.service';
import { PolymarketSyncProcessor } from './polymarket-sync.processor';
import { KalshiSyncProcessor } from './kalshi-sync.processor';

@Module({
  imports: [
    BullModule.registerQueue(
      { name: 'sync-polymarket' },
      { name: 'sync-kalshi' },
    ),
    PolymarketModule,
    KalshiModule,
    MarketAggregatorModule,
  ],
  providers: [SyncSchedulerService, PolymarketSyncProcessor, KalshiSyncProcessor],
  exports: [SyncSchedulerService],
})
export class SyncModule {}

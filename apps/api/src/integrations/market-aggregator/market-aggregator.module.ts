import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { BullModule } from '@nestjs/bullmq';
import { DatabaseModule } from '../../database';
import { PolymarketModule } from '../polymarket/polymarket.module';
import { KalshiModule } from '../kalshi/kalshi.module';
import { EventMatcherModule } from '../event-matcher/event-matcher.module';
import { MarketAggregatorService } from './market-aggregator.service';
import { MarketStoreService } from './market-store.service';
import { SyncController } from './sync.controller';

@Module({
  imports: [
    ConfigModule,
    DatabaseModule,
    PolymarketModule,
    KalshiModule,
    EventMatcherModule,
    BullModule.registerQueue(
      { name: 'sync-polymarket' },
      { name: 'sync-kalshi' },
    ),
  ],
  providers: [MarketAggregatorService, MarketStoreService],
  controllers: [SyncController],
  exports: [MarketAggregatorService, MarketStoreService],
})
export class MarketAggregatorModule {}

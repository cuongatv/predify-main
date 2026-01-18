import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { DatabaseModule } from '../../database';
import { PolymarketModule } from '../polymarket/polymarket.module';
import { KalshiModule } from '../kalshi/kalshi.module';
import { MarketAggregatorService } from './market-aggregator.service';
import { SyncController } from './sync.controller';

@Module({
  imports: [ConfigModule, DatabaseModule, PolymarketModule, KalshiModule],
  providers: [MarketAggregatorService],
  controllers: [SyncController],
  exports: [MarketAggregatorService],
})
export class MarketAggregatorModule {}

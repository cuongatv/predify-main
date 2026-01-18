import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { ConfigModule } from '@nestjs/config';
import { DatabaseModule } from '../../database';
import { PolymarketService } from './polymarket.service';
import { KalshiService } from './kalshi.service';
import { MarketAggregatorService } from './market-aggregator.service';
import { SyncController } from './sync.controller';

/**
 * Module for external API integration services
 */
@Module({
  imports: [
    HttpModule.register({
      timeout: 10000,
      maxRedirects: 5,
    }),
    ConfigModule,
    DatabaseModule,
  ],
  controllers: [SyncController],
  providers: [PolymarketService, KalshiService, MarketAggregatorService],
  exports: [PolymarketService, KalshiService, MarketAggregatorService],
})
export class ExternalServicesModule {}

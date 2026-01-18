import { Module } from '@nestjs/common';
import { PolymarketModule } from './polymarket/polymarket.module';
import { KalshiModule } from './kalshi/kalshi.module';
import { MarketAggregatorModule } from './market-aggregator/market-aggregator.module';

/**
 * Module for external platform integrations
 */
@Module({
  imports: [PolymarketModule, KalshiModule, MarketAggregatorModule],
  exports: [PolymarketModule, KalshiModule, MarketAggregatorModule],
})
export class IntegrationsModule {}

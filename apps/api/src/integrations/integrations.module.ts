import { Module } from '@nestjs/common';
import { PolymarketModule } from './polymarket/polymarket.module';
import { KalshiModule } from './kalshi/kalshi.module';
import { MarketAggregatorModule } from './market-aggregator/market-aggregator.module';
import { EventMatcherModule } from './event-matcher/event-matcher.module';

/**
 * Module for external platform integrations
 */
@Module({
  imports: [
    PolymarketModule,
    KalshiModule,
    MarketAggregatorModule,
    EventMatcherModule,
  ],
  exports: [
    PolymarketModule,
    KalshiModule,
    MarketAggregatorModule,
    EventMatcherModule,
  ],
})
export class IntegrationsModule {}

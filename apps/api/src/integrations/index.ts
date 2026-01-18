// Types
export type{
  TransformedMarket,
  TransformedContract,
  TransformedPriceHistory,
} from './types';

// Services
export { PolymarketService } from './polymarket/polymarket.service';
export { KalshiService } from './kalshi/kalshi.service';
export { MarketAggregatorService } from './market-aggregator/market-aggregator.service';

// Modules
export { PolymarketModule } from './polymarket/polymarket.module';
export { KalshiModule } from './kalshi/kalshi.module';
export { MarketAggregatorModule } from './market-aggregator/market-aggregator.module';
export { IntegrationsModule } from './integrations.module';

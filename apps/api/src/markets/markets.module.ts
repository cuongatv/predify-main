import { Module } from '@nestjs/common';
import { MarketsService } from './markets.service';
import { MarketsController } from './markets.controller';
import { MarketsGateway } from './markets.gateway';
import { PolymarketModule } from '../integrations/polymarket/polymarket.module';

@Module({
  imports: [PolymarketModule],
  controllers: [MarketsController],
  providers: [MarketsService, MarketsGateway],
})
export class MarketsModule {}

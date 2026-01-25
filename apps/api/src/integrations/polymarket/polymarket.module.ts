import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { ConfigModule } from '@nestjs/config';
import { PolymarketService } from './polymarket.service';
import { PolymarketApiService } from './polymarket-api.service';

@Module({
  imports: [
    HttpModule.register({
      timeout: 10000,
      maxRedirects: 5,
    }),
    ConfigModule,
  ],
  providers: [PolymarketService, PolymarketApiService],
  exports: [PolymarketService, PolymarketApiService],
})
export class PolymarketModule {}

import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { ConfigModule } from '@nestjs/config';
import { KalshiService } from './kalshi.service';
import { KalshiApiService } from './kalshi-api.service';

@Module({
  imports: [
    HttpModule.register({
      timeout: 10000,
      maxRedirects: 5,
    }),
    ConfigModule,
  ],
  providers: [KalshiService, KalshiApiService],
  exports: [KalshiService, KalshiApiService],
})
export class KalshiModule {}

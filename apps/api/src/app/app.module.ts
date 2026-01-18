import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { DatabaseModule } from '../database';
import { MarketsModule } from '../markets/markets.module';
import { ExternalServicesModule } from '../services/external';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env'],
    }),
    DatabaseModule,
    MarketsModule,
    ExternalServicesModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}

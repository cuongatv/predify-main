import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { BullModule } from '@nestjs/bullmq';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { DatabaseModule } from '../database';
import { MarketsModule } from '../markets/markets.module';
import { EventsModule } from '../events/events.module';
import { EventGroupsModule } from '../event-groups/event-groups.module';
import { SeriesModule } from '../series/series.module';
import { IntegrationsModule } from '../integrations';
import { SyncModule } from '../sync/sync.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env'],
    }),
    ScheduleModule.forRoot(),
    BullModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        connection: {
          host: config.get('REDIS_HOST', 'localhost'),
          port: config.get<number>('REDIS_PORT', 6379),
          password: config.get('REDIS_PASSWORD', undefined),
          db: config.get<number>('REDIS_DB', 0),
        },
      }),
    }),
    DatabaseModule,
    MarketsModule,
    EventsModule,
    EventGroupsModule,
    SeriesModule,
    IntegrationsModule,
    SyncModule.register(),
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}

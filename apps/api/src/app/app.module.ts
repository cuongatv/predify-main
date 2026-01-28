import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { DatabaseModule } from '../database';
import { MarketsModule } from '../markets/markets.module';
import { EventsModule } from '../events/events.module';
import { EventGroupsModule } from '../event-groups/event-groups.module';
import { SeriesModule } from '../series/series.module';
import { IntegrationsModule } from '../integrations';
import { AdminModule } from '../admin/admin.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env'],
    }),
    DatabaseModule,
    MarketsModule,
    EventsModule,
    EventGroupsModule,
    SeriesModule,
    IntegrationsModule,
    AdminModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}

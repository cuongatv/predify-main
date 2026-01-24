import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { DatabaseModule } from '../../database';
import { EventMatcherService } from './event-matcher.service';

@Module({
  imports: [DatabaseModule, ConfigModule],
  providers: [EventMatcherService],
  exports: [EventMatcherService],
})
export class EventMatcherModule {}

import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { SYNC_JOB_OPTIONS } from './sync.constants';

@Injectable()
export class SyncSchedulerService {
  private readonly logger = new Logger(SyncSchedulerService.name);

  constructor(
    @InjectQueue('sync-polymarket') private readonly polymarketQueue: Queue,
    @InjectQueue('sync-kalshi') private readonly kalshiQueue: Queue,
  ) {}

  @Cron(CronExpression.EVERY_5_MINUTES)
  async triggerScheduledSync(): Promise<void> {
    this.logger.log('Cron tick: enqueuing sync jobs for all platforms');
    await Promise.all([
      this.triggerPolymarketSync(),
      this.triggerKalshiSync(),
    ]);
  }

  async triggerPolymarketSync(): Promise<void> {
    this.logger.log('Enqueuing sync:polymarket job');
    await this.polymarketQueue.add('sync:polymarket', {}, SYNC_JOB_OPTIONS);
  }

  async triggerKalshiSync(): Promise<void> {
    this.logger.log('Enqueuing sync:kalshi job');
    await this.kalshiQueue.add('sync:kalshi', {}, SYNC_JOB_OPTIONS);
  }

  async triggerAllSync(): Promise<void> {
    await Promise.all([this.triggerPolymarketSync(), this.triggerKalshiSync()]);
  }
}

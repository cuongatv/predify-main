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
    @InjectQueue('event-maintenance') private readonly maintenanceQueue: Queue,
  ) {}

  // ==========================================================================
  // Market Sync (every 2 minutes)
  // ==========================================================================

  @Cron(CronExpression.EVERY_2_MINUTES)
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

  // ==========================================================================
  // Maintenance: Stale Check (every 15 minutes)
  // ==========================================================================

  @Cron('*/15 * * * *')
  async triggerStaleCheck(): Promise<void> {
    this.logger.log('Cron tick: enqueuing stale-check job');
    await this.maintenanceQueue.add('stale-check', {}, SYNC_JOB_OPTIONS);
  }

  // ==========================================================================
  // Maintenance: Event Matching (every 10 minutes)
  // ==========================================================================

  @Cron('*/10 * * * *')
  async triggerEventMatch(): Promise<void> {
    this.logger.log('Cron tick: enqueuing event-match job');
    await this.maintenanceQueue.add('event-match', {}, SYNC_JOB_OPTIONS);
  }

  // ==========================================================================
  // Maintenance: Group Promotion (every 30 minutes)
  // ==========================================================================

  @Cron('*/30 * * * *')
  async triggerGroupPromotion(): Promise<void> {
    this.logger.log('Cron tick: enqueuing group-promotion job');
    await this.maintenanceQueue.add('group-promotion', {}, SYNC_JOB_OPTIONS);
  }
}

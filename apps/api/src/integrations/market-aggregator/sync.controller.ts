import { Controller, Post, Get, Param, Body, Logger } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBody } from '@nestjs/swagger';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { MarketAggregatorService } from './market-aggregator.service';
import { SYNC_JOB_OPTIONS } from '../../sync/sync.constants';

/**
 * Controller for managing market data synchronization.
 * Bulk sync is triggered via BullMQ queues; per-event sync calls the aggregator service directly.
 */
@ApiTags('Sync')
@Controller('sync')
export class SyncController {
  private readonly logger = new Logger(SyncController.name);

  constructor(
    private readonly aggregatorService: MarketAggregatorService,
    @InjectQueue('sync-polymarket') private readonly polymarketQueue: Queue,
    @InjectQueue('sync-kalshi') private readonly kalshiQueue: Queue,
  ) {}

  // ==========================================================================
  // Trigger Sync Endpoints
  // ==========================================================================

  /**
   * Manually trigger sync for all markets from all platforms (enqueues BullMQ jobs)
   */
  @Post('trigger/all')
  @ApiOperation({ summary: 'Enqueue sync jobs for all platforms' })
  @ApiResponse({ status: 200, description: 'Sync jobs enqueued successfully' })
  async syncAll() {
    this.logger.log('Manual sync triggered for all platforms');
    try {
      await Promise.all([
        this.polymarketQueue.add('sync:polymarket', {}, SYNC_JOB_OPTIONS),
        this.kalshiQueue.add('sync:kalshi', {}, SYNC_JOB_OPTIONS),
      ]);
      return {
        success: true,
        message: 'Sync jobs enqueued for all platforms',
      };
    } catch (error) {
      this.logger.error('Error enqueuing sync jobs:', error);
      const message = error instanceof Error ? error.message : String(error);
      return {
        success: false,
        message,
      };
    }
  }

  /**
   * Manually trigger sync for Polymarket only (enqueues BullMQ job)
   */
  @Post('trigger/polymarket')
  @ApiOperation({ summary: 'Enqueue sync job for Polymarket' })
  @ApiResponse({ status: 200, description: 'Polymarket sync job enqueued' })
  async syncPolymarket() {
    this.logger.log('Manual sync triggered for Polymarket');
    try {
      await this.polymarketQueue.add('sync:polymarket', {}, SYNC_JOB_OPTIONS);
      return {
        success: true,
        message: 'Polymarket sync job enqueued',
      };
    } catch (error) {
      this.logger.error('Error enqueuing Polymarket sync job:', error);
      const message = error instanceof Error ? error.message : String(error);
      return {
        success: false,
        message,
      };
    }
  }

  /**
   * Manually trigger sync for Kalshi only (enqueues BullMQ job)
   */
  @Post('trigger/kalshi')
  @ApiOperation({ summary: 'Enqueue sync job for Kalshi' })
  @ApiResponse({ status: 200, description: 'Kalshi sync job enqueued' })
  async syncKalshi() {
    this.logger.log('Manual sync triggered for Kalshi');
    try {
      await this.kalshiQueue.add('sync:kalshi', {}, SYNC_JOB_OPTIONS);
      return {
        success: true,
        message: 'Kalshi sync job enqueued',
      };
    } catch (error) {
      this.logger.error('Error enqueuing Kalshi sync job:', error);
      const message = error instanceof Error ? error.message : String(error);
      return {
        success: false,
        message,
      };
    }
  }

  /**
   * Sync a specific event by platform and external ID (direct, not queued)
   */
  @Post('trigger/event')
  @ApiOperation({ summary: 'Sync a specific event by platform and external ID' })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['platform', 'externalId'],
      properties: {
        platform: { type: 'string', enum: ['polymarket', 'kalshi'] },
        externalId: { type: 'string', description: 'Event ID (Polymarket) or Event ticker (Kalshi)' },
      },
    },
  })
  @ApiResponse({ status: 200, description: 'Event synced successfully' })
  @ApiResponse({ status: 404, description: 'Event not found' })
  async syncEvent(
    @Body() body: { platform: 'polymarket' | 'kalshi'; externalId: string },
  ) {
    this.logger.log(
      `Manual sync triggered for event ${body.externalId} on ${body.platform}`,
    );
    try {
      const result = await this.aggregatorService.syncEvent(
        body.platform,
        body.externalId,
      );
      if (result) {
        return {
          success: true,
          message: 'Event synced successfully',
          data: result,
        };
      }
      return {
        success: false,
        message: 'Event not found',
      };
    } catch (error) {
      this.logger.error('Error syncing event:', error);
      const message = error instanceof Error ? error.message : String(error);
      return {
        success: false,
        message,
      };
    }
  }
}

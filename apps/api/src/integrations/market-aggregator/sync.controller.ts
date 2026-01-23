import { Controller, Post, Get, Param, Body, Logger } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiParam, ApiBody } from '@nestjs/swagger';
import { MarketAggregatorService } from './market-aggregator.service';

/**
 * Controller for managing market data synchronization
 */
@ApiTags('Sync')
@Controller('sync')
export class SyncController {
  private readonly logger = new Logger(SyncController.name);

  constructor(private readonly aggregatorService: MarketAggregatorService) {}

  // ==========================================================================
  // Status Endpoints
  // ==========================================================================

  /**
   * Get sync status
   */
  @Get('status')
  @ApiOperation({ summary: 'Get overall sync status' })
  @ApiResponse({ status: 200, description: 'Sync status retrieved successfully' })
  getSyncStatus() {
    const status = this.aggregatorService.getSyncStatus();
    return {
      success: true,
      data: status,
    };
  }

  /**
   * Get sync status for all platforms
   */
  @Get('status/platforms')
  @ApiOperation({ summary: 'Get sync status for all platforms' })
  @ApiResponse({ status: 200, description: 'Platform sync statuses retrieved' })
  getAllPlatformSyncStatus() {
    const statuses = this.aggregatorService.getAllPlatformSyncStatus();
    return {
      success: true,
      data: statuses,
    };
  }

  /**
   * Get sync status for a specific platform
   */
  @Get('status/:platform')
  @ApiOperation({ summary: 'Get sync status for a specific platform' })
  @ApiParam({ name: 'platform', enum: ['polymarket', 'kalshi'] })
  @ApiResponse({ status: 200, description: 'Platform sync status retrieved' })
  getPlatformSyncStatus(@Param('platform') platform: 'polymarket' | 'kalshi') {
    const status = this.aggregatorService.getPlatformSyncStatus(platform);
    return {
      success: true,
      data: status,
    };
  }

  // ==========================================================================
  // Trigger Sync Endpoints
  // ==========================================================================

  /**
   * Manually trigger sync for all markets from all platforms
   */
  @Post('trigger/all')
  @ApiOperation({ summary: 'Sync all events from all platforms' })
  @ApiResponse({ status: 200, description: 'Sync completed successfully' })
  @ApiResponse({ status: 409, description: 'Sync already in progress' })
  async syncAll() {
    this.logger.log('Manual sync triggered for all platforms');
    try {
      const result = await this.aggregatorService.syncAllMarkets();
      return {
        success: true,
        message: 'All platforms synced successfully',
        data: result,
      };
    } catch (error) {
      this.logger.error('Error in manual sync:', error);
      const message = error instanceof Error ? error.message : String(error);
      return {
        success: false,
        message,
      };
    }
  }

  /**
   * Manually trigger sync for Polymarket only
   */
  @Post('trigger/polymarket')
  @ApiOperation({ summary: 'Sync all events from Polymarket' })
  @ApiResponse({ status: 200, description: 'Polymarket sync completed' })
  async syncPolymarket() {
    this.logger.log('Manual sync triggered for Polymarket');
    try {
      const result = await this.aggregatorService.syncPolymarket();
      return {
        success: true,
        message: 'Polymarket synced successfully',
        data: result,
      };
    } catch (error) {
      this.logger.error('Error syncing Polymarket:', error);
      const message = error instanceof Error ? error.message : String(error);
      return {
        success: false,
        message,
      };
    }
  }

  /**
   * Manually trigger sync for Kalshi only
   */
  @Post('trigger/kalshi')
  @ApiOperation({ summary: 'Sync all events from Kalshi' })
  @ApiResponse({ status: 200, description: 'Kalshi sync completed' })
  async syncKalshi() {
    this.logger.log('Manual sync triggered for Kalshi');
    try {
      const result = await this.aggregatorService.syncKalshi();
      return {
        success: true,
        message: 'Kalshi synced successfully',
        data: result,
      };
    } catch (error) {
      this.logger.error('Error syncing Kalshi:', error);
      const message = error instanceof Error ? error.message : String(error);
      return {
        success: false,
        message,
      };
    }
  }

  /**
   * Sync a specific event by platform and external ID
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
    @Body() body: { platform: 'polymarket' | 'kalshi'; externalId: string }
  ) {
    this.logger.log(
      `Manual sync triggered for event ${body.externalId} on ${body.platform}`
    );
    try {
      const result = await this.aggregatorService.syncEvent(
        body.platform,
        body.externalId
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

  /**
   * Sync price history for a specific contract
   */
  @Post('trigger/price-history')
  @ApiOperation({ summary: 'Sync price history for a specific contract' })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['platform', 'contractExternalId'],
      properties: {
        platform: { type: 'string', enum: ['polymarket', 'kalshi'] },
        contractExternalId: { type: 'string', description: 'Contract external ID' },
        startDate: { type: 'string', format: 'date-time', description: 'Start date for history' },
        endDate: { type: 'string', format: 'date-time', description: 'End date for history' },
      },
    },
  })
  @ApiResponse({ status: 200, description: 'Price history synced successfully' })
  async syncPriceHistory(
    @Body()
    body: {
      platform: 'polymarket' | 'kalshi';
      contractExternalId: string;
      startDate?: string;
      endDate?: string;
    }
  ) {
    this.logger.log(
      `Manual sync triggered for price history: ${body.contractExternalId}`
    );
    try {
      const startDate = body.startDate ? new Date(body.startDate) : undefined;
      const endDate = body.endDate ? new Date(body.endDate) : undefined;

      const count = await this.aggregatorService.syncPriceHistory(
        body.platform,
        body.contractExternalId,
        startDate,
        endDate
      );

      return {
        success: true,
        message: `Synced ${count} price points`,
        data: { count },
      };
    } catch (error) {
      this.logger.error('Error syncing price history:', error);
      const message = error instanceof Error ? error.message : String(error);
      return {
        success: false,
        message,
      };
    }
  }

  // ==========================================================================
  // Schedule Management Endpoints
  // ==========================================================================

  /**
   * Start scheduled sync
   */
  @Post('schedule/start')
  @ApiOperation({ summary: 'Start scheduled market synchronization' })
  @ApiResponse({ status: 200, description: 'Scheduled sync started' })
  startScheduledSync() {
    this.logger.log('Starting scheduled sync');
    this.aggregatorService.startScheduledSync();
    return {
      success: true,
      message: 'Scheduled sync started',
    };
  }

  /**
   * Stop scheduled sync
   */
  @Post('schedule/stop')
  @ApiOperation({ summary: 'Stop scheduled market synchronization' })
  @ApiResponse({ status: 200, description: 'Scheduled sync stopped' })
  stopScheduledSync() {
    this.logger.log('Stopping scheduled sync');
    this.aggregatorService.stopScheduledSync();
    return {
      success: true,
      message: 'Scheduled sync stopped',
    };
  }
}

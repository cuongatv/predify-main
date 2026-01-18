import { Controller, Post, Get, Body, Logger } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { MarketAggregatorService } from './market-aggregator.service';

/**
 * Controller for managing market data synchronization
 */
@ApiTags('Sync')
@Controller('sync')
export class SyncController {
  private readonly logger = new Logger(SyncController.name);

  constructor(private readonly aggregatorService: MarketAggregatorService) {}

  /**
   * Manually trigger sync for all markets
   */
  @Post('all')
  @ApiOperation({ summary: 'Sync all markets from all platforms' })
  @ApiResponse({ status: 200, description: 'Sync completed successfully' })
  @ApiResponse({ status: 500, description: 'Sync failed' })
  async syncAll() {
    this.logger.log('Manual sync triggered for all markets');
    try {
      const result = await this.aggregatorService.syncAllMarkets();
      return {
        success: true,
        message: 'Markets synced successfully',
        data: result,
      };
    } catch (error) {
      this.logger.error('Error in manual sync:', error);
      return {
        success: false,
        message: error.message,
      };
    }
  }

  /**
   * Sync a specific market
   */
  @Post('market')
  @ApiOperation({ summary: 'Sync a specific market by platform and external ID' })
  @ApiResponse({ status: 200, description: 'Market synced successfully' })
  @ApiResponse({ status: 404, description: 'Market not found' })
  async syncMarket(
    @Body() body: { platform: 'polymarket' | 'kalshi'; externalId: string }
  ) {
    this.logger.log(
      `Manual sync triggered for market ${body.externalId} on ${body.platform}`
    );
    try {
      const result = await this.aggregatorService.syncMarket(
        body.platform,
        body.externalId
      );
      return {
        success: result,
        message: result ? 'Market synced successfully' : 'Market not found',
      };
    } catch (error) {
      this.logger.error('Error syncing market:', error);
      return {
        success: false,
        message: error.message,
      };
    }
  }

  /**
   * Sync price history for a specific contract
   */
  @Post('price-history')
  @ApiOperation({ summary: 'Sync price history for a specific contract' })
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
      return {
        success: false,
        message: error.message,
      };
    }
  }

  /**
   * Get sync status
   */
  @Get('status')
  @ApiOperation({ summary: 'Get current sync status' })
  @ApiResponse({ status: 200, description: 'Sync status retrieved successfully' })
  getSyncStatus() {
    const status = this.aggregatorService.getSyncStatus();
    return {
      success: true,
      data: status,
    };
  }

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

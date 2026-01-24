import { Injectable, Logger, OnModuleInit, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Inject } from '@nestjs/common';
import { eq, and } from 'drizzle-orm';
import { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import * as schema from '../../database/schema';
import { PolymarketService } from '../polymarket/polymarket.service';
import { KalshiService } from '../kalshi/kalshi.service';
import { EventMatcherService } from '../event-matcher/event-matcher.service';
import {
  TransformedEvent,
  TransformedMarket,
  TransformedContract,
  TransformedSeries,
  TransformedPriceHistory,
  SyncResult,
  SyncStatus,
  PlatformSyncStatus,
} from '../types';
import { DATABASE_CONNECTION } from '../../database';

/**
 * Platform sync state tracking
 */
interface PlatformSyncState {
  lastSyncAt: Date | null;
  lastSuccessAt: Date | null;
  errorCount: number;
  lastError: string | null;
}

/**
 * Service to aggregate market data from multiple platforms and sync with database
 * Uses Event-first approach: Event → Market → Contract hierarchy
 */
@Injectable()
export class MarketAggregatorService implements OnModuleInit {
  private readonly logger = new Logger(MarketAggregatorService.name);
  private syncInterval: NodeJS.Timeout | null = null;
  private isSyncing = false;

  // Configurable sync intervals
  private readonly polymarketIntervalMs: number;
  private readonly kalshiIntervalMs: number;
  private readonly defaultIntervalMs = 5 * 60 * 1000; // 5 minutes

  // Platform sync state tracking
  private platformSyncState: Record<'polymarket' | 'kalshi', PlatformSyncState> = {
    polymarket: {
      lastSyncAt: null,
      lastSuccessAt: null,
      errorCount: 0,
      lastError: null,
    },
    kalshi: {
      lastSyncAt: null,
      lastSuccessAt: null,
      errorCount: 0,
      lastError: null,
    },
  };

  constructor(
    @Inject(DATABASE_CONNECTION)
    private readonly db: PostgresJsDatabase<typeof schema>,
    private readonly polymarketService: PolymarketService,
    private readonly kalshiService: KalshiService,
    private readonly configService: ConfigService,
    @Optional() private readonly eventMatcherService?: EventMatcherService
  ) {
    // Load configurable intervals from environment
    this.polymarketIntervalMs =
      parseInt(this.configService.get<string>('POLYMARKET_SYNC_INTERVAL_MS') || '', 10) ||
      this.defaultIntervalMs;
    this.kalshiIntervalMs =
      parseInt(this.configService.get<string>('KALSHI_SYNC_INTERVAL_MS') || '', 10) ||
      this.defaultIntervalMs;
  }

  /**
   * Initialize module and start sync schedule
   */
  async onModuleInit() {
    this.logger.log('MarketAggregatorService initialized');

    // Start scheduled sync (can be disabled via env var)
    const enableAutoSync =
      this.configService.get<string>('ENABLE_AUTO_SYNC') !== 'false';
    if (enableAutoSync) {
      this.startScheduledSync();
    }
  }

  /**
   * Start scheduled market synchronization
   */
  startScheduledSync(): void {
    if (this.syncInterval) {
      this.logger.warn('Scheduled sync already running');
      return;
    }

    this.logger.log(
      `Starting scheduled sync every ${this.defaultIntervalMs / 1000} seconds`
    );

    // Run initial sync
    this.syncAllMarkets().catch((error) => {
      this.logger.error('Error in initial sync:', error);
    });

    // Schedule periodic sync
    this.syncInterval = setInterval(() => {
      if (!this.isSyncing) {
        this.syncAllMarkets().catch((error) => {
          this.logger.error('Error in scheduled sync:', error);
        });
      } else {
        this.logger.warn('Previous sync still running, skipping this interval');
      }
    }, this.defaultIntervalMs);
  }

  /**
   * Stop scheduled market synchronization
   */
  stopScheduledSync(): void {
    if (this.syncInterval) {
      clearInterval(this.syncInterval);
      this.syncInterval = null;
      this.logger.log('Scheduled sync stopped');
    }
  }

  // ==========================================================================
  // Main Sync Methods
  // ==========================================================================

  /**
   * Sync all markets from both platforms
   */
  async syncAllMarkets(): Promise<SyncResult> {
    if (this.isSyncing) {
      this.logger.warn('Sync already in progress, skipping');
      throw new Error('Sync already in progress');
    }

    this.isSyncing = true;
    const startTime = Date.now();
    this.logger.log('Starting market sync from all platforms');

    const result: SyncResult = {
      polymarket: { events: 0, markets: 0, contracts: 0 },
      kalshi: { series: 0, events: 0, markets: 0, contracts: 0 },
      total: { events: 0, markets: 0, contracts: 0 },
    };

    try {
      // Sync from both platforms with staggered timing
      const [polymarketResult, kalshiResult] = await Promise.allSettled([
        this.syncPolymarket(),
        // Stagger Kalshi sync by 5 seconds to avoid simultaneous API calls
        new Promise<{ events: number; markets: number; contracts: number }>(
          (resolve, reject) => {
            setTimeout(async () => {
              try {
                const res = await this.syncKalshi();
                resolve(res);
              } catch (err) {
                reject(err);
              }
            }, 5000);
          }
        ),
      ]);

      // Process Polymarket results
      if (polymarketResult.status === 'fulfilled') {
        result.polymarket = {
          events: polymarketResult.value.events,
          markets: polymarketResult.value.markets,
          contracts: polymarketResult.value.contracts,
        };
        this.logger.log(
          `Synced from Polymarket: ${result.polymarket.events} events, ${result.polymarket.markets} markets, ${result.polymarket.contracts} contracts`
        );
      } else {
        this.logger.error('Failed to sync Polymarket:', polymarketResult.reason);
      }

      // Process Kalshi results
      if (kalshiResult.status === 'fulfilled') {
        result.kalshi = {
          series: kalshiResult.value.series || 0,
          events: kalshiResult.value.events,
          markets: kalshiResult.value.markets,
          contracts: kalshiResult.value.contracts,
        };
        this.logger.log(
          `Synced from Kalshi: ${result.kalshi.series} series, ${result.kalshi.events} events, ${result.kalshi.markets} markets, ${result.kalshi.contracts} contracts`
        );
      } else {
        this.logger.error('Failed to sync Kalshi:', kalshiResult.reason);
      }

      // Calculate totals
      result.total = {
        events: result.polymarket.events + result.kalshi.events,
        markets: result.polymarket.markets + result.kalshi.markets,
        contracts: result.polymarket.contracts + result.kalshi.contracts,
      };

      const duration = Date.now() - startTime;
      this.logger.log(
        `Market sync completed in ${duration}ms. Total: ${result.total.events} events, ${result.total.markets} markets, ${result.total.contracts} contracts`
      );

      // Run batch matching if enabled and service is available
      const enableAutoMatching =
        this.configService.get<string>('ENABLE_AUTO_MATCHING') !== 'false';
      if (enableAutoMatching && this.eventMatcherService) {
        this.logger.log('Running post-sync event matching...');
        try {
          const matchResult = await this.eventMatcherService.runBatchMatching();
          this.logger.log(
            `Event matching complete: ${matchResult.matched} matched, ${matchResult.groupsCreated} groups created, ${matchResult.eventsLinked} events linked`
          );
        } catch (matchError) {
          this.logger.error('Error during event matching:', matchError);
          // Don't throw - matching failure shouldn't fail the sync
        }
      }

      return result;
    } catch (error) {
      this.logger.error('Error during market sync:', error);
      throw error;
    } finally {
      this.isSyncing = false;
    }
  }

  /**
   * Sync Polymarket data: Events → Markets → Contracts
   */
  async syncPolymarket(): Promise<{
    events: number;
    markets: number;
    contracts: number;
  }> {
    const platform = 'polymarket';
    this.platformSyncState[platform].lastSyncAt = new Date();
    this.logger.log('Starting Polymarket sync');

    let eventsCount = 0;
    let marketsCount = 0;
    let contractsCount = 0;

    try {
      // Fetch events from Polymarket (primary entry point)
      const events = await this.polymarketService.fetchEvents(100);

      for (const event of events) {
        try {
          const result = await this.storeEvent(event);
          eventsCount++;
          marketsCount += result.markets;
          contractsCount += result.contracts;
        } catch (error) {
          this.logger.error(
            `Error storing Polymarket event ${event.externalId}:`,
            error
          );
        }
      }

      // Update sync state on success
      this.platformSyncState[platform].lastSuccessAt = new Date();
      this.platformSyncState[platform].errorCount = 0;
      this.platformSyncState[platform].lastError = null;

      this.logger.log(
        `Polymarket sync complete: ${eventsCount} events, ${marketsCount} markets, ${contractsCount} contracts`
      );

      return { events: eventsCount, markets: marketsCount, contracts: contractsCount };
    } catch (error) {
      // Update sync state on error with exponential backoff tracking
      this.platformSyncState[platform].errorCount++;
      this.platformSyncState[platform].lastError =
        error instanceof Error ? error.message : String(error);

      this.logger.error('Polymarket sync failed:', error);
      throw error;
    }
  }

  /**
   * Sync Kalshi data: Series → Events → Markets → Contracts
   */
  async syncKalshi(): Promise<{
    series: number;
    events: number;
    markets: number;
    contracts: number;
  }> {
    const platform = 'kalshi';
    this.platformSyncState[platform].lastSyncAt = new Date();
    this.logger.log('Starting Kalshi sync');

    let seriesCount = 0;
    let eventsCount = 0;
    let marketsCount = 0;
    let contractsCount = 0;

    try {
      // Step 1: Fetch and store Series
      const seriesList = await this.kalshiService.fetchSeries(100);
      for (const series of seriesList) {
        try {
          await this.storeSeries(series);
          seriesCount++;
        } catch (error) {
          this.logger.error(`Error storing Kalshi series ${series.ticker}:`, error);
        }
      }

      // Step 2: Fetch and store Events (with nested markets)
      const events = await this.kalshiService.fetchEvents(100);

      for (const event of events) {
        try {
          const result = await this.storeEvent(event);
          eventsCount++;
          marketsCount += result.markets;
          contractsCount += result.contracts;
        } catch (error) {
          this.logger.error(
            `Error storing Kalshi event ${event.externalId}:`,
            error
          );
        }
      }

      // Update sync state on success
      this.platformSyncState[platform].lastSuccessAt = new Date();
      this.platformSyncState[platform].errorCount = 0;
      this.platformSyncState[platform].lastError = null;

      this.logger.log(
        `Kalshi sync complete: ${seriesCount} series, ${eventsCount} events, ${marketsCount} markets, ${contractsCount} contracts`
      );

      return {
        series: seriesCount,
        events: eventsCount,
        markets: marketsCount,
        contracts: contractsCount,
      };
    } catch (error) {
      // Update sync state on error
      this.platformSyncState[platform].errorCount++;
      this.platformSyncState[platform].lastError =
        error instanceof Error ? error.message : String(error);

      this.logger.error('Kalshi sync failed:', error);
      throw error;
    }
  }

  /**
   * Sync a specific event by platform and external ID
   */
  async syncEvent(
    platform: 'polymarket' | 'kalshi',
    externalId: string
  ): Promise<{ markets: number; contracts: number } | null> {
    this.logger.log(`Syncing event ${externalId} from ${platform}`);

    try {
      let event: TransformedEvent | null = null;

      if (platform === 'polymarket') {
        event = await this.polymarketService.fetchEventById(externalId);
      } else if (platform === 'kalshi') {
        event = await this.kalshiService.fetchEventByTicker(externalId);
      }

      if (!event) {
        this.logger.warn(`Event ${externalId} not found on ${platform}`);
        return null;
      }

      const result = await this.storeEvent(event);
      this.logger.log(
        `Successfully synced event ${externalId} from ${platform}: ${result.markets} markets, ${result.contracts} contracts`
      );
      return result;
    } catch (error) {
      this.logger.error(
        `Error syncing event ${externalId} from ${platform}:`,
        error
      );
      throw error;
    }
  }

  // ==========================================================================
  // Storage Methods
  // ==========================================================================

  /**
   * Store a Series in database (upsert) - Kalshi only
   */
  private async storeSeries(series: TransformedSeries): Promise<string> {
    try {
      // Check if series exists
      const [existing] = await this.db
        .select()
        .from(schema.series)
        .where(eq(schema.series.ticker, series.ticker))
        .limit(1);

      if (existing) {
        // Update existing series
        const [updated] = await this.db
          .update(schema.series)
          .set({
            name: series.name,
            description: series.description,
            category: series.category,
            metadata: series.metadata,
            updatedAt: new Date(),
          })
          .where(eq(schema.series.id, existing.id))
          .returning();

        return updated.id;
      } else {
        // Insert new series
        const [inserted] = await this.db
          .insert(schema.series)
          .values({
            ticker: series.ticker,
            name: series.name,
            description: series.description,
            category: series.category,
            metadata: series.metadata,
          })
          .returning();

        return inserted.id;
      }
    } catch (error) {
      this.logger.error(`Error in storeSeries for ${series.ticker}:`, error);
      throw error;
    }
  }

  /**
   * Store an Event with its Markets and Contracts (upsert)
   */
  private async storeEvent(
    event: TransformedEvent
  ): Promise<{ markets: number; contracts: number }> {
    let marketsCount = 0;
    let contractsCount = 0;

    try {
      // Find series ID for Kalshi events
      let seriesId: string | null = null;
      if (event.platform === 'kalshi' && event.seriesTicker) {
        const [series] = await this.db
          .select()
          .from(schema.series)
          .where(eq(schema.series.ticker, event.seriesTicker))
          .limit(1);
        seriesId = series?.id || null;
      }

      // Check if event exists
      const [existingEvent] = await this.db
        .select()
        .from(schema.events)
        .where(
          and(
            eq(schema.events.externalId, event.externalId),
            eq(schema.events.platform, event.platform)
          )
        )
        .limit(1);

      let eventId: string;

      if (existingEvent) {
        // Update existing event
        const [updated] = await this.db
          .update(schema.events)
          .set({
            name: event.name,
            description: event.description,
            category: event.category,
            status: event.status,
            startDate: event.startDate,
            endDate: event.endDate,
            slug: event.slug,
            eventTicker: event.eventTicker,
            seriesTicker: event.seriesTicker,
            mutuallyExclusive: event.mutuallyExclusive,
            seriesId,
            metadata: event.metadata,
            updatedAt: new Date(),
          })
          .where(eq(schema.events.id, existingEvent.id))
          .returning();

        eventId = updated.id;
      } else {
        // Insert new event
        const [inserted] = await this.db
          .insert(schema.events)
          .values({
            platform: event.platform,
            externalId: event.externalId,
            seriesId,
            name: event.name,
            description: event.description,
            category: event.category,
            status: event.status,
            startDate: event.startDate,
            endDate: event.endDate,
            slug: event.slug,
            eventTicker: event.eventTicker,
            seriesTicker: event.seriesTicker,
            mutuallyExclusive: event.mutuallyExclusive,
            metadata: event.metadata,
          })
          .returning();

        eventId = inserted.id;
      }

      // Store markets within this event
      for (const market of event.markets) {
        const result = await this.storeMarket(eventId, market);
        marketsCount++;
        contractsCount += result.contracts;
      }

      return { markets: marketsCount, contracts: contractsCount };
    } catch (error) {
      this.logger.error(`Error in storeEvent for ${event.externalId}:`, error);
      throw error;
    }
  }

  /**
   * Store a Market with its Contracts (upsert)
   */
  private async storeMarket(
    eventId: string,
    market: TransformedMarket
  ): Promise<{ contracts: number }> {
    let contractsCount = 0;

    try {
      // Check if market exists
      const [existingMarket] = await this.db
        .select()
        .from(schema.markets)
        .where(
          and(
            eq(schema.markets.externalId, market.externalId),
            eq(schema.markets.platform, market.platform)
          )
        )
        .limit(1);

      let marketId: string;

      if (existingMarket) {
        // Update existing market
        const [updated] = await this.db
          .update(schema.markets)
          .set({
            eventId,
            name: market.name,
            description: market.description,
            question: market.question,
            status: market.status,
            openTime: market.openTime,
            closeTime: market.closeTime,
            expirationTime: market.expirationTime,
            resolutionSource: market.resolutionSource,
            result: market.result,
            conditionId: market.conditionId,
            marketSlug: market.marketSlug,
            ticker: market.ticker,
            marketType: market.marketType,
            totalVolume: market.totalVolume,
            totalLiquidity: market.totalLiquidity,
            tags: market.tags,
            metadata: market.metadata,
            updatedAt: new Date(),
          })
          .where(eq(schema.markets.id, existingMarket.id))
          .returning();

        marketId = updated.id;
      } else {
        // Insert new market
        const [inserted] = await this.db
          .insert(schema.markets)
          .values({
            eventId,
            platform: market.platform,
            externalId: market.externalId,
            name: market.name,
            description: market.description,
            question: market.question,
            status: market.status,
            openTime: market.openTime,
            closeTime: market.closeTime,
            expirationTime: market.expirationTime,
            resolutionSource: market.resolutionSource,
            result: market.result,
            conditionId: market.conditionId,
            marketSlug: market.marketSlug,
            ticker: market.ticker,
            marketType: market.marketType,
            totalVolume: market.totalVolume,
            totalLiquidity: market.totalLiquidity,
            tags: market.tags,
            metadata: market.metadata,
          })
          .returning();

        marketId = inserted.id;
      }

      // Store contracts within this market
      for (const contract of market.contracts) {
        await this.storeContract(marketId, market.platform, contract);
        contractsCount++;
      }

      return { contracts: contractsCount };
    } catch (error) {
      this.logger.error(`Error in storeMarket for ${market.externalId}:`, error);
      throw error;
    }
  }

  /**
   * Store a Contract in database (upsert)
   */
  private async storeContract(
    marketId: string,
    platform: 'polymarket' | 'kalshi',
    contract: TransformedContract
  ): Promise<void> {
    try {
      // Check if contract exists
      const [existingContract] = await this.db
        .select()
        .from(schema.contracts)
        .where(
          and(
            eq(schema.contracts.externalId, contract.externalId),
            eq(schema.contracts.platform, platform)
          )
        )
        .limit(1);

      if (existingContract) {
        // Update existing contract
        await this.db
          .update(schema.contracts)
          .set({
            marketId,
            name: contract.name,
            outcome: contract.outcome,
            currentPrice: contract.currentPrice,
            bidPrice: contract.bidPrice,
            askPrice: contract.askPrice,
            volume: contract.volume,
            liquidity: contract.liquidity,
            tokenId: contract.tokenId,
            clobTokenId: contract.clobTokenId,
            isWinner: contract.isWinner,
            metadata: contract.metadata,
            updatedAt: new Date(),
          })
          .where(eq(schema.contracts.id, existingContract.id));
      } else {
        // Insert new contract
        await this.db.insert(schema.contracts).values({
          marketId,
          platform,
          externalId: contract.externalId,
          name: contract.name,
          outcome: contract.outcome,
          currentPrice: contract.currentPrice,
          bidPrice: contract.bidPrice,
          askPrice: contract.askPrice,
          volume: contract.volume,
          liquidity: contract.liquidity,
          tokenId: contract.tokenId,
          clobTokenId: contract.clobTokenId,
          isWinner: contract.isWinner,
          metadata: contract.metadata,
        });
      }
    } catch (error) {
      this.logger.error(
        `Error in storeContract for ${contract.externalId}:`,
        error
      );
      throw error;
    }
  }

  // ==========================================================================
  // Price History Methods
  // ==========================================================================

  /**
   * Sync price history for a specific contract
   */
  async syncPriceHistory(
    platform: 'polymarket' | 'kalshi',
    contractExternalId: string,
    startDate?: Date,
    endDate?: Date
  ): Promise<number> {
    this.logger.log(
      `Syncing price history for contract ${contractExternalId} from ${platform}`
    );

    try {
      let priceHistory: TransformedPriceHistory[];

      if (platform === 'polymarket') {
        priceHistory = await this.polymarketService.fetchPriceHistory(
          contractExternalId,
          startDate,
          endDate
        );
      } else if (platform === 'kalshi') {
        priceHistory = await this.kalshiService.fetchPriceHistory(
          contractExternalId,
          startDate,
          endDate
        );
      } else {
        throw new Error(`Unknown platform: ${platform}`);
      }

      // Find the contract in database
      const [contract] = await this.db
        .select()
        .from(schema.contracts)
        .where(eq(schema.contracts.externalId, contractExternalId))
        .limit(1);

      if (!contract) {
        this.logger.warn(
          `Contract ${contractExternalId} not found in database`
        );
        return 0;
      }

      // Insert price history
      const count = await this.storePriceHistory(contract.id, priceHistory);
      this.logger.log(
        `Synced ${count} price points for contract ${contractExternalId}`
      );
      return count;
    } catch (error) {
      this.logger.error(
        `Error syncing price history for ${contractExternalId}:`,
        error
      );
      throw error;
    }
  }

  /**
   * Store price history for a contract
   */
  private async storePriceHistory(
    contractId: string,
    priceHistory: TransformedPriceHistory[]
  ): Promise<number> {
    if (priceHistory.length === 0) {
      return 0;
    }

    try {
      // Insert price history records
      const values = priceHistory.map((point) => ({
        contractId,
        price: point.price,
        bidPrice: point.bidPrice,
        askPrice: point.askPrice,
        volume: point.volume,
        timestamp: point.timestamp,
      }));

      await this.db.insert(schema.prices).values(values).onConflictDoNothing();

      return values.length;
    } catch (error) {
      this.logger.error(`Error in storePriceHistory:`, error);
      throw error;
    }
  }

  // ==========================================================================
  // Status Methods
  // ==========================================================================

  /**
   * Get sync status
   */
  getSyncStatus(): SyncStatus {
    return {
      isSyncing: this.isSyncing,
      isScheduled: this.syncInterval !== null,
      intervalMs: this.defaultIntervalMs,
      lastSyncAt: this.getLatestSyncTime(),
      lastSuccessAt: this.getLatestSuccessTime(),
      errorCount: this.getTotalErrorCount(),
      lastError: this.getLatestError(),
    };
  }

  /**
   * Get sync status for a specific platform
   */
  getPlatformSyncStatus(platform: 'polymarket' | 'kalshi'): PlatformSyncStatus {
    const state = this.platformSyncState[platform];
    return {
      platform,
      lastSyncAt: state.lastSyncAt,
      lastSuccessAt: state.lastSuccessAt,
      errorCount: state.errorCount,
      lastError: state.lastError,
    };
  }

  /**
   * Get sync status for all platforms
   */
  getAllPlatformSyncStatus(): PlatformSyncStatus[] {
    return [
      this.getPlatformSyncStatus('polymarket'),
      this.getPlatformSyncStatus('kalshi'),
    ];
  }

  private getLatestSyncTime(): Date | null {
    const polymarket = this.platformSyncState.polymarket.lastSyncAt;
    const kalshi = this.platformSyncState.kalshi.lastSyncAt;
    if (!polymarket) return kalshi;
    if (!kalshi) return polymarket;
    return polymarket > kalshi ? polymarket : kalshi;
  }

  private getLatestSuccessTime(): Date | null {
    const polymarket = this.platformSyncState.polymarket.lastSuccessAt;
    const kalshi = this.platformSyncState.kalshi.lastSuccessAt;
    if (!polymarket) return kalshi;
    if (!kalshi) return polymarket;
    return polymarket > kalshi ? polymarket : kalshi;
  }

  private getTotalErrorCount(): number {
    return (
      this.platformSyncState.polymarket.errorCount +
      this.platformSyncState.kalshi.errorCount
    );
  }

  private getLatestError(): string | null {
    const polyError = this.platformSyncState.polymarket.lastError;
    const kalshiError = this.platformSyncState.kalshi.lastError;
    // Return the most recent error
    if (polyError && !kalshiError) return `Polymarket: ${polyError}`;
    if (!polyError && kalshiError) return `Kalshi: ${kalshiError}`;
    if (polyError && kalshiError) {
      const polyTime = this.platformSyncState.polymarket.lastSyncAt;
      const kalshiTime = this.platformSyncState.kalshi.lastSyncAt;
      if (polyTime && kalshiTime) {
        return polyTime > kalshiTime
          ? `Polymarket: ${polyError}`
          : `Kalshi: ${kalshiError}`;
      }
    }
    return null;
  }
}

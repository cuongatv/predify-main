import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Inject } from '@nestjs/common';
import { eq, and } from 'drizzle-orm';
import { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import * as schema from '../../database/schema';
import { PolymarketService } from '../polymarket/polymarket.service';
import { KalshiService } from '../kalshi/kalshi.service';
import { TransformedMarket, TransformedContract, SyncResult, SyncStatus } from '../types';
import { DATABASE_CONNECTION } from '../../database';

/**
 * Service to aggregate market data from multiple platforms and sync with database
 */
@Injectable()
export class MarketAggregatorService implements OnModuleInit {
  private readonly logger = new Logger(MarketAggregatorService.name);
  private syncInterval: NodeJS.Timeout | null = null;
  private readonly SYNC_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes
  private isSyncing = false;

  constructor(
    @Inject(DATABASE_CONNECTION) private readonly db: PostgresJsDatabase<typeof schema>,
    private readonly polymarketService: PolymarketService,
    private readonly kalshiService: KalshiService,
    private readonly configService: ConfigService
  ) {}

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
      `Starting scheduled sync every ${this.SYNC_INTERVAL_MS / 1000} seconds`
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
    }, this.SYNC_INTERVAL_MS);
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

    try {
      // Fetch from both platforms in parallel
      const [polymarketMarkets, kalshiMarkets] = await Promise.allSettled([
        this.polymarketService.fetchMarkets(100),
        this.kalshiService.fetchMarkets(100),
      ]);

      let polymarketCount = 0;
      let kalshiCount = 0;

      // Process Polymarket results
      if (polymarketMarkets.status === 'fulfilled') {
        polymarketCount = await this.storeMarkets(polymarketMarkets.value);
        this.logger.log(`Synced ${polymarketCount} markets from Polymarket`);
      } else {
        this.logger.error(
          'Failed to fetch Polymarket markets:',
          polymarketMarkets.reason
        );
      }

      // Process Kalshi results
      if (kalshiMarkets.status === 'fulfilled') {
        kalshiCount = await this.storeMarkets(kalshiMarkets.value);
        this.logger.log(`Synced ${kalshiCount} markets from Kalshi`);
      } else {
        this.logger.error(
          'Failed to fetch Kalshi markets:',
          kalshiMarkets.reason
        );
      }

      const duration = Date.now() - startTime;
      const total = polymarketCount + kalshiCount;
      this.logger.log(
        `Market sync completed in ${duration}ms. Total: ${total} markets (Polymarket: ${polymarketCount}, Kalshi: ${kalshiCount})`
      );

      return { polymarket: polymarketCount, kalshi: kalshiCount, total };
    } catch (error) {
      this.logger.error('Error during market sync:', error);
      throw error;
    } finally {
      this.isSyncing = false;
    }
  }

  /**
   * Sync a specific market by platform and external ID
   */
  async syncMarket(
    platform: 'polymarket' | 'kalshi',
    externalId: string
  ): Promise<boolean> {
    this.logger.log(`Syncing market ${externalId} from ${platform}`);

    try {
      let market: TransformedMarket | null = null;

      if (platform === 'polymarket') {
        market = await this.polymarketService.fetchMarketById(externalId);
      } else if (platform === 'kalshi') {
        market = await this.kalshiService.fetchMarketById(externalId);
      }

      if (!market) {
        this.logger.warn(`Market ${externalId} not found on ${platform}`);
        return false;
      }

      await this.storeMarket(market);
      this.logger.log(
        `Successfully synced market ${externalId} from ${platform}`
      );
      return true;
    } catch (error) {
      this.logger.error(
        `Error syncing market ${externalId} from ${platform}:`,
        error
      );
      throw error;
    }
  }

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
      let priceHistory;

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
   * Store multiple markets in database (upsert)
   */
  private async storeMarkets(markets: TransformedMarket[]): Promise<number> {
    let count = 0;
    for (const market of markets) {
      try {
        await this.storeMarket(market);
        count++;
      } catch (error) {
        this.logger.error(`Error storing market ${market.externalId}:`, error);
        // Continue with other markets
      }
    }
    return count;
  }

  /**
   * Store a single market in database (upsert)
   */
  private async storeMarket(market: TransformedMarket): Promise<void> {
    try {
      // Check if market already exists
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
            name: market.name,
            description: market.description,
            category: market.category,
            status: market.status,
            endDate: market.endDate,
            resolutionSource: market.resolutionSource,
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
            externalId: market.externalId,
            platform: market.platform,
            name: market.name,
            description: market.description,
            category: market.category,
            status: market.status,
            endDate: market.endDate,
            resolutionSource: market.resolutionSource,
            metadata: market.metadata,
          })
          .returning();

        marketId = inserted.id;
      }

      // Store contracts
      for (const contract of market.contracts) {
        await this.storeContract(marketId, contract);
      }
    } catch (error) {
      this.logger.error(
        `Error in storeMarket for ${market.externalId}:`,
        error
      );
      throw error;
    }
  }

  /**
   * Store a contract in database (upsert)
   */
  private async storeContract(
    marketId: string,
    contract: TransformedContract
  ): Promise<void> {
    try {
      // Check if contract already exists
      const [existingContract] = await this.db
        .select()
        .from(schema.contracts)
        .where(eq(schema.contracts.externalId, contract.externalId))
        .limit(1);

      if (existingContract) {
        // Update existing contract
        await this.db
          .update(schema.contracts)
          .set({
            name: contract.name,
            outcome: contract.outcome,
            currentPrice: contract.currentPrice,
            volume: contract.volume,
            liquidity: contract.liquidity,
            metadata: contract.metadata,
            updatedAt: new Date(),
          })
          .where(eq(schema.contracts.id, existingContract.id));
      } else {
        // Insert new contract
        await this.db.insert(schema.contracts).values({
          marketId,
          externalId: contract.externalId,
          name: contract.name,
          outcome: contract.outcome,
          currentPrice: contract.currentPrice,
          volume: contract.volume,
          liquidity: contract.liquidity,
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

  /**
   * Store price history for a contract
   */
  private async storePriceHistory(
    contractId: string,
    priceHistory: Array<{ timestamp: Date; price: string; volume: string | null }>
  ): Promise<number> {
    if (priceHistory.length === 0) {
      return 0;
    }

    try {
      // Insert price history records
      const values = priceHistory.map((point) => ({
        contractId,
        price: point.price,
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

  /**
   * Get sync status
   */
  getSyncStatus(): SyncStatus {
    return {
      isSyncing: this.isSyncing,
      isScheduled: this.syncInterval !== null,
      intervalMs: this.SYNC_INTERVAL_MS,
    };
  }
}

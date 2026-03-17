import { Injectable, Logger } from '@nestjs/common';
import { Inject } from '@nestjs/common';
import { eq, sql } from 'drizzle-orm';
import { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import * as schema from '../../database/schema';
import {
  TransformedEvent,
  TransformedMarket,
  TransformedSeries,
} from '../types';
import { DATABASE_CONNECTION } from '../../database';

/**
 * Result of upserting an event
 */
export interface UpsertEventResult {
  eventId: string;
  marketsCount: number;
}

/**
 * Service responsible for persisting market data to the database.
 * Uses onConflictDoUpdate (upsert) for idempotent writes.
 * Extracted from MarketAggregatorService in Phase 2 to support BullMQ processor architecture.
 */
@Injectable()
export class MarketStoreService {
  private readonly logger = new Logger(MarketStoreService.name);

  constructor(
    @Inject(DATABASE_CONNECTION)
    private readonly db: PostgresJsDatabase<typeof schema>,
  ) {}

  /**
   * Upsert a Series record (Kalshi-only). Returns the series UUID.
   */
  async upsertSeries(series: TransformedSeries): Promise<string> {
    try {
      const [result] = await this.db
        .insert(schema.series)
        .values({
          ticker: series.ticker,
          name: series.name,
          description: series.description ?? null,
          category: series.category ?? null,
          metadata: series.metadata ?? null,
        })
        .onConflictDoUpdate({
          target: [schema.series.ticker],
          set: {
            name: sql`excluded.name`,
            description: sql`excluded.description`,
            category: sql`excluded.category`,
            metadata: sql`excluded.metadata`,
            updatedAt: sql`now()`,
          },
        })
        .returning({ id: schema.series.id });

      return result.id;
    } catch (error) {
      this.logger.error(`Error in upsertSeries for ${series.ticker}:`, error);
      throw error;
    }
  }

  /**
   * Upsert an Event and all its nested Markets.
   * Returns eventId, markets count, and whether this is a newly inserted event.
   */
  async upsertEvent(event: TransformedEvent): Promise<UpsertEventResult> {
    let marketsCount = 0;

    try {
      // Resolve series ID for Kalshi events
      let seriesId: string | null = null;
      if (event.platform === 'kalshi' && event.seriesTicker) {
        const [seriesRow] = await this.db
          .select({ id: schema.series.id })
          .from(schema.series)
          .where(eq(schema.series.ticker, event.seriesTicker))
          .limit(1);
        seriesId = seriesRow?.id ?? null;
      }

      const [result] = await this.db
        .insert(schema.events)
        .values({
          platform: event.platform,
          externalId: event.externalId,
          seriesId,
          name: event.name,
          description: event.description ?? null,
          category: event.category ?? null,
          status: event.status ?? 'active',
          startDate: event.startDate ?? null,
          endDate: event.endDate ?? null,
          slug: event.slug ?? null,
          eventTicker: event.eventTicker ?? null,
          seriesTicker: event.seriesTicker ?? null,
          mutuallyExclusive: event.mutuallyExclusive ?? null,
          icon: event.icon ?? null,
          metadata: event.metadata ?? null,
        })
        .onConflictDoUpdate({
          target: [schema.events.externalId, schema.events.platform],
          set: {
            name: sql`excluded.name`,
            description: sql`excluded.description`,
            category: sql`excluded.category`,
            status: sql`excluded.status`,
            startDate: sql`excluded.start_date`,
            endDate: sql`excluded.end_date`,
            slug: sql`excluded.slug`,
            eventTicker: sql`excluded.event_ticker`,
            seriesTicker: sql`excluded.series_ticker`,
            mutuallyExclusive: sql`excluded.mutually_exclusive`,
            icon: sql`excluded.icon`,
            seriesId: sql`excluded.series_id`,
            metadata: sql`excluded.metadata`,
            updatedAt: sql`now()`,
          },
        })
        .returning({ id: schema.events.id });

      const eventId = result.id;

      // Upsert all markets belonging to this event
      for (const market of event.markets) {
        await this.upsertMarket(eventId, market);
        marketsCount++;
      }

      return { eventId, marketsCount };
    } catch (error) {
      this.logger.error(`Error in upsertEvent for ${event.externalId}:`, error);
      throw error;
    }
  }

  /**
   * Upsert a single Market record.
   */
  private async upsertMarket(
    eventId: string,
    market: TransformedMarket,
  ): Promise<void> {
    try {
      await this.db
        .insert(schema.markets)
        .values({
          eventId,
          platform: market.platform,
          externalId: market.externalId,
          name: market.name,
          description: market.description ?? null,
          question: market.question ?? null,
          status: market.status ?? 'active',
          openTime: market.openTime ?? null,
          closeTime: market.closeTime ?? null,
          expirationTime: market.expirationTime ?? null,
          resolutionSource: market.resolutionSource ?? null,
          result: market.result ?? null,
          conditionId: market.conditionId ?? null,
          marketSlug: market.marketSlug ?? null,
          ticker: market.ticker ?? null,
          marketType: market.marketType ?? null,
          outcomes: market.outcomes ?? null,
          outcomePrices: market.outcomePrices ?? null,
          clobTokenIds: market.clobTokenIds ?? null,
          yesBid: market.yesBid ? String(market.yesBid) : null,
          yesAsk: market.yesAsk ? String(market.yesAsk) : null,
          noBid: market.noBid ? String(market.noBid) : null,
          noAsk: market.noAsk ? String(market.noAsk) : null,
          yesSubTitle: market.yesSubTitle ?? null,
          noSubTitle: market.noSubTitle ?? null,
          lastPrice: market.lastPrice ? String(market.lastPrice) : null,
          bestBid: market.bestBid ? String(market.bestBid) : null,
          bestAsk: market.bestAsk ? String(market.bestAsk) : null,
          totalVolume: market.totalVolume ?? '0',
          volume24h: market.volume24h ?? '0',
          volume1w: market.volume1w ?? '0',
          volume1m: market.volume1m ?? '0',
          totalLiquidity: market.totalLiquidity ?? '0',
          icon: market.icon ?? null,
          tags: market.tags ?? null,
          metadata: market.metadata ?? null,
        })
        .onConflictDoUpdate({
          target: [schema.markets.externalId, schema.markets.platform],
          set: {
            eventId: sql`excluded.event_id`,
            name: sql`excluded.name`,
            description: sql`excluded.description`,
            question: sql`excluded.question`,
            status: sql`excluded.status`,
            openTime: sql`excluded.open_time`,
            closeTime: sql`excluded.close_time`,
            expirationTime: sql`excluded.expiration_time`,
            resolutionSource: sql`excluded.resolution_source`,
            result: sql`excluded.result`,
            conditionId: sql`excluded.condition_id`,
            marketSlug: sql`excluded.market_slug`,
            ticker: sql`excluded.ticker`,
            marketType: sql`excluded.market_type`,
            outcomes: sql`excluded.outcomes`,
            outcomePrices: sql`excluded.outcome_prices`,
            clobTokenIds: sql`excluded.clob_token_ids`,
            yesBid: sql`excluded.yes_bid`,
            yesAsk: sql`excluded.yes_ask`,
            noBid: sql`excluded.no_bid`,
            noAsk: sql`excluded.no_ask`,
            yesSubTitle: sql`excluded.yes_sub_title`,
            noSubTitle: sql`excluded.no_sub_title`,
            lastPrice: sql`excluded.last_price`,
            bestBid: sql`excluded.best_bid`,
            bestAsk: sql`excluded.best_ask`,
            totalVolume: sql`excluded.total_volume`,
            volume24h: sql`excluded.volume_24h`,
            volume1w: sql`excluded.volume_1w`,
            volume1m: sql`excluded.volume_1m`,
            totalLiquidity: sql`excluded.total_liquidity`,
            icon: sql`excluded.icon`,
            tags: sql`excluded.tags`,
            metadata: sql`excluded.metadata`,
            updatedAt: sql`now()`,
          },
        });
    } catch (error) {
      this.logger.error(`Error in upsertMarket for ${market.externalId}:`, error);
      throw error;
    }
  }

}

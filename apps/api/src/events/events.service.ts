import { Injectable, Inject, NotFoundException } from '@nestjs/common';
import { DATABASE_CONNECTION } from '../database';
import { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { eq, and, desc, asc, count, sql, SQL } from 'drizzle-orm';
import * as schema from '../database/schema';

export interface ListEventsInput {
  platform?: 'polymarket' | 'kalshi';
  category?: string;
  status?: 'active' | 'closed' | 'resolved';
  hasMarketGroup?: boolean;
  limit: number;
  offset: number;
  sort: string;
  order: 'asc' | 'desc';
}

@Injectable()
export class EventsService {
  constructor(
    @Inject(DATABASE_CONNECTION)
    private readonly db: PostgresJsDatabase<typeof schema>
  ) {}

  /**
   * List all events with pagination and filters
   */
  async findAll(query: ListEventsInput) {
    const { platform, category, status, hasMarketGroup, limit, offset, sort, order } =
      query;

    // Build dynamic where conditions
    const conditions: SQL[] = [];
    if (platform) conditions.push(eq(schema.events.platform, platform));
    if (category) conditions.push(eq(schema.events.category, category));
    if (status) conditions.push(eq(schema.events.status, status));
    if (hasMarketGroup === true) {
      conditions.push(sql`${schema.events.marketGroupId} IS NOT NULL`);
    } else if (hasMarketGroup === false) {
      conditions.push(sql`${schema.events.marketGroupId} IS NULL`);
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    // Get sort column
    const sortColumn = this.getSortColumn(sort);
    const orderFn = order === 'desc' ? desc : asc;

    // Get events with aggregated market/contract data
    const eventsWithStats = await this.db
      .select({
        // Event fields
        id: schema.events.id,
        externalId: schema.events.externalId,
        platform: schema.events.platform,
        name: schema.events.name,
        description: schema.events.description,
        category: schema.events.category,
        status: schema.events.status,
        startDate: schema.events.startDate,
        endDate: schema.events.endDate,
        slug: schema.events.slug,
        eventTicker: schema.events.eventTicker,
        seriesTicker: schema.events.seriesTicker,
        mutuallyExclusive: schema.events.mutuallyExclusive,
        marketGroupId: schema.events.marketGroupId,
        seriesId: schema.events.seriesId,
        createdAt: schema.events.createdAt,
        updatedAt: schema.events.updatedAt,
        // Aggregated
        marketCount: count(schema.markets.id),
        totalVolume: sql<string>`COALESCE(SUM(${schema.markets.totalVolume}), 0)::text`,
        totalLiquidity: sql<string>`COALESCE(SUM(${schema.markets.totalLiquidity}), 0)::text`,
      })
      .from(schema.events)
      .leftJoin(schema.markets, eq(schema.events.id, schema.markets.eventId))
      .where(whereClause)
      .groupBy(schema.events.id)
      .orderBy(orderFn(sortColumn))
      .limit(limit)
      .offset(offset);

    // Get total count for pagination
    const countQuery = this.db
      .select({ totalCount: count() })
      .from(schema.events);

    if (whereClause) {
      countQuery.where(whereClause);
    }

    const [countResult] = await countQuery;
    const totalCount = Number(countResult?.totalCount || 0);

    return {
      data: eventsWithStats.map((event) => ({
        id: event.id,
        externalId: event.externalId,
        platform: event.platform,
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
        marketGroupId: event.marketGroupId,
        seriesId: event.seriesId,
        marketCount: Number(event.marketCount),
        totalVolume: event.totalVolume || '0',
        totalLiquidity: event.totalLiquidity || '0',
        createdAt: event.createdAt,
        updatedAt: event.updatedAt,
      })),
      pagination: {
        total: totalCount,
        limit,
        offset,
        hasMore: offset + limit < totalCount,
      },
    };
  }

  /**
   * Get single event with all markets and contracts
   */
  async findOne(id: string) {
    const event = await this.db.query.events.findFirst({
      where: eq(schema.events.id, id),
      with: {
        series: true,
        marketGroup: true,
        markets: {
          with: {
            contracts: true,
          },
        },
      },
    });

    if (!event) {
      throw new NotFoundException(`Event with ID "${id}" not found`);
    }

    // Calculate aggregated values
    const totalVolume = event.markets.reduce(
      (sum, m) => sum + parseFloat(m.totalVolume || '0'),
      0
    );
    const totalLiquidity = event.markets.reduce(
      (sum, m) => sum + parseFloat(m.totalLiquidity || '0'),
      0
    );
    const contractCount = event.markets.reduce(
      (sum, m) => sum + m.contracts.length,
      0
    );

    return {
      id: event.id,
      externalId: event.externalId,
      platform: event.platform,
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
      createdAt: event.createdAt,
      updatedAt: event.updatedAt,
      // Aggregated stats
      marketCount: event.markets.length,
      contractCount,
      totalVolume: totalVolume.toFixed(2),
      totalLiquidity: totalLiquidity.toFixed(2),
      // Series (Kalshi)
      series: event.series
        ? {
            id: event.series.id,
            ticker: event.series.ticker,
            name: event.series.name,
            category: event.series.category,
          }
        : null,
      // MarketGroup if linked
      marketGroup: event.marketGroup
        ? {
            id: event.marketGroup.id,
            name: event.marketGroup.name,
            slug: event.marketGroup.slug,
            category: event.marketGroup.category,
          }
        : null,
      // Markets with contracts
      markets: event.markets.map((m) => ({
        id: m.id,
        externalId: m.externalId,
        platform: m.platform,
        name: m.name,
        question: m.question,
        status: m.status,
        openTime: m.openTime,
        closeTime: m.closeTime,
        totalVolume: m.totalVolume,
        totalLiquidity: m.totalLiquidity,
        ticker: m.ticker,
        conditionId: m.conditionId,
        contracts: m.contracts.map((c) => ({
          id: c.id,
          externalId: c.externalId,
          platform: c.platform,
          name: c.name,
          outcome: c.outcome,
          currentPrice: c.currentPrice,
          bidPrice: c.bidPrice,
          askPrice: c.askPrice,
          volume: c.volume,
          liquidity: c.liquidity,
          tokenId: c.tokenId,
          clobTokenId: c.clobTokenId,
          isWinner: c.isWinner,
        })),
      })),
    };
  }

  /**
   * Get event by external ID and platform
   */
  async findByExternalId(platform: 'polymarket' | 'kalshi', externalId: string) {
    const event = await this.db.query.events.findFirst({
      where: and(
        eq(schema.events.platform, platform),
        eq(schema.events.externalId, externalId)
      ),
      with: {
        series: true,
        marketGroup: true,
        markets: {
          with: {
            contracts: true,
          },
        },
      },
    });

    if (!event) {
      throw new NotFoundException(
        `Event with external ID "${externalId}" on ${platform} not found`
      );
    }

    return this.formatEventResponse(event);
  }

  /**
   * Get events by market group ID
   */
  async findByMarketGroup(marketGroupId: string) {
    const events = await this.db.query.events.findMany({
      where: eq(schema.events.marketGroupId, marketGroupId),
      with: {
        series: true,
        markets: {
          with: {
            contracts: true,
          },
        },
      },
    });

    return events.map((event) => this.formatEventResponse(event));
  }

  /**
   * Format event response with all nested data
   */
  private formatEventResponse(event: typeof schema.events.$inferSelect & {
    series?: typeof schema.series.$inferSelect | null;
    marketGroup?: typeof schema.marketGroups.$inferSelect | null;
    markets: Array<
      typeof schema.markets.$inferSelect & {
        contracts: Array<typeof schema.contracts.$inferSelect>;
      }
    >;
  }) {
    const totalVolume = event.markets.reduce(
      (sum, m) => sum + parseFloat(m.totalVolume || '0'),
      0
    );
    const totalLiquidity = event.markets.reduce(
      (sum, m) => sum + parseFloat(m.totalLiquidity || '0'),
      0
    );

    return {
      id: event.id,
      externalId: event.externalId,
      platform: event.platform,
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
      createdAt: event.createdAt,
      updatedAt: event.updatedAt,
      marketCount: event.markets.length,
      contractCount: event.markets.reduce((sum, m) => sum + m.contracts.length, 0),
      totalVolume: totalVolume.toFixed(2),
      totalLiquidity: totalLiquidity.toFixed(2),
      series: event.series
        ? {
            id: event.series.id,
            ticker: event.series.ticker,
            name: event.series.name,
          }
        : null,
      marketGroup: event.marketGroup
        ? {
            id: event.marketGroup.id,
            name: event.marketGroup.name,
            slug: event.marketGroup.slug,
          }
        : null,
      markets: event.markets.map((m) => ({
        id: m.id,
        externalId: m.externalId,
        name: m.name,
        question: m.question,
        status: m.status,
        totalVolume: m.totalVolume,
        totalLiquidity: m.totalLiquidity,
        contracts: m.contracts.map((c) => ({
          id: c.id,
          name: c.name,
          outcome: c.outcome,
          currentPrice: c.currentPrice,
          bidPrice: c.bidPrice,
          askPrice: c.askPrice,
          isWinner: c.isWinner,
        })),
      })),
    };
  }

  /**
   * Get sort column for events
   */
  private getSortColumn(sort: string) {
    const sortMap: Record<string, typeof schema.events.createdAt> = {
      createdAt: schema.events.createdAt,
      name: schema.events.name,
      endDate: schema.events.endDate,
    };

    return sortMap[sort] || schema.events.createdAt;
  }
}

import { Injectable, Inject, NotFoundException } from '@nestjs/common';
import { DATABASE_CONNECTION } from '../database';
import { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { eq, and, desc, asc, count, sql, SQL } from 'drizzle-orm';
import * as schema from '../database/schema';

export interface ListEventsInput {
  platform?: 'polymarket' | 'kalshi';
  category?: string;
  status?: 'active' | 'closed' | 'resolved';
  hasEventGroup?: boolean;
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
    const {
      platform,
      category,
      status,
      hasEventGroup,
      limit,
      offset,
      sort,
      order,
    } = query;

    // Build dynamic where conditions
    const conditions: SQL[] = [];
    if (platform) conditions.push(eq(schema.events.platform, platform));
    if (category) conditions.push(eq(schema.events.category, category));
    if (status) conditions.push(eq(schema.events.status, status));
    if (hasEventGroup === true) {
      conditions.push(sql`${schema.events.eventGroupId} IS NOT NULL`);
    } else if (hasEventGroup === false) {
      conditions.push(sql`${schema.events.eventGroupId} IS NULL`);
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    // Get sort column
    const sortColumn = this.getSortColumn(sort);
    const orderFn = order === 'desc' ? desc : asc;

    // Get events with aggregated market data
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
        eventGroupId: schema.events.eventGroupId,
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
        eventGroupId: event.eventGroupId,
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
   * Get single event with all markets
   * NOTE: Using market-level outcome data instead of contracts
   */
  async findOne(id: string) {
    const event = await this.db.query.events.findFirst({
      where: eq(schema.events.id, id),
      with: {
        series: true,
        eventGroup: true,
        markets: true,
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
      // EventGroup if linked
      eventGroup: event.eventGroup
        ? {
            id: event.eventGroup.id,
            name: event.eventGroup.name,
            slug: event.eventGroup.slug,
            category: event.eventGroup.category,
          }
        : null,
      // Markets with outcome data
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
        // Polymarket outcome data
        outcomes: m.outcomes,
        outcomePrices: m.outcomePrices,
        clobTokenIds: m.clobTokenIds,
        // Kalshi outcome data
        yesBid: m.yesBid,
        yesAsk: m.yesAsk,
        noBid: m.noBid,
        noAsk: m.noAsk,
        yesSubTitle: m.yesSubTitle,
        noSubTitle: m.noSubTitle,
        // Common
        lastPrice: m.lastPrice,
        bestBid: m.bestBid,
        bestAsk: m.bestAsk,
        result: m.result,
      })),
    };
  }

  /**
   * Get event by external ID and platform
   */
  async findByExternalId(
    platform: 'polymarket' | 'kalshi',
    externalId: string
  ) {
    const event = await this.db.query.events.findFirst({
      where: and(
        eq(schema.events.platform, platform),
        eq(schema.events.externalId, externalId)
      ),
      with: {
        series: true,
        eventGroup: true,
        markets: true,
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
   * Get events by event group ID
   */
  async findByEventGroup(eventGroupId: string) {
    const events = await this.db.query.events.findMany({
      where: eq(schema.events.eventGroupId, eventGroupId),
      with: {
        series: true,
        markets: true,
      },
    });

    return events.map((event) => this.formatEventResponse(event));
  }

  /**
   * Format event response with all nested data
   * NOTE: Using market-level outcome data instead of contracts
   */
  private formatEventResponse(
    event: typeof schema.events.$inferSelect & {
      series?: typeof schema.series.$inferSelect | null;
      eventGroup?: typeof schema.eventGroups.$inferSelect | null;
      markets: Array<typeof schema.markets.$inferSelect>;
    }
  ) {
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
      totalVolume: totalVolume.toFixed(2),
      totalLiquidity: totalLiquidity.toFixed(2),
      series: event.series
        ? {
            id: event.series.id,
            ticker: event.series.ticker,
            name: event.series.name,
          }
        : null,
      eventGroup: event.eventGroup
        ? {
            id: event.eventGroup.id,
            name: event.eventGroup.name,
            slug: event.eventGroup.slug,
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
        // Polymarket outcome data
        outcomes: m.outcomes,
        outcomePrices: m.outcomePrices,
        clobTokenIds: m.clobTokenIds,
        // Kalshi outcome data
        yesBid: m.yesBid,
        yesAsk: m.yesAsk,
        noBid: m.noBid,
        noAsk: m.noAsk,
        yesSubTitle: m.yesSubTitle,
        noSubTitle: m.noSubTitle,
        // Common
        lastPrice: m.lastPrice,
        bestBid: m.bestBid,
        bestAsk: m.bestAsk,
        result: m.result,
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

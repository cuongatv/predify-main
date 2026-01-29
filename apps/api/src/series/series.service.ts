import { Injectable, Inject, NotFoundException } from '@nestjs/common';
import { DATABASE_CONNECTION } from '../database';
import { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { eq, desc, asc, count, SQL, and } from 'drizzle-orm';
import type { PgColumn } from 'drizzle-orm/pg-core';
import * as schema from '../database/schema';

export interface ListSeriesInput {
  category?: string;
  limit: number;
  offset: number;
  sort: string;
  order: 'asc' | 'desc';
}

@Injectable()
export class SeriesService {
  constructor(
    @Inject(DATABASE_CONNECTION)
    private readonly db: PostgresJsDatabase<typeof schema>
  ) {}

  /**
   * List all Kalshi series with pagination
   */
  async findAll(query: ListSeriesInput) {
    const { category, limit, offset, sort, order } = query;

    // Build where conditions
    const conditions: SQL[] = [];
    if (category) conditions.push(eq(schema.series.category, category));

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    // Get sort column
    const sortColumn = this.getSortColumn(sort);
    const orderFn = order === 'desc' ? desc : asc;

    // Get series with event count
    const seriesWithStats = await this.db
      .select({
        id: schema.series.id,
        ticker: schema.series.ticker,
        name: schema.series.name,
        description: schema.series.description,
        category: schema.series.category,
        metadata: schema.series.metadata,
        createdAt: schema.series.createdAt,
        updatedAt: schema.series.updatedAt,
        eventCount: count(schema.events.id),
      })
      .from(schema.series)
      .leftJoin(schema.events, eq(schema.series.id, schema.events.seriesId))
      .where(whereClause)
      .groupBy(schema.series.id)
      .orderBy(orderFn(sortColumn))
      .limit(limit)
      .offset(offset);

    // Get total count
    const countQuery = this.db.select({ totalCount: count() }).from(schema.series);

    if (whereClause) {
      countQuery.where(whereClause);
    }

    const [countResult] = await countQuery;
    const totalCount = Number(countResult?.totalCount || 0);

    return {
      data: seriesWithStats.map((s) => ({
        ...s,
        eventCount: Number(s.eventCount),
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
   * Get series by ticker with all events
   */
  async findByTicker(ticker: string) {
    const seriesData = await this.db.query.series.findFirst({
      where: eq(schema.series.ticker, ticker),
      with: {
        events: {
          with: {
            markets: {
              with: {
                contracts: true,
              },
            },
          },
        },
      },
    });

    if (!seriesData) {
      throw new NotFoundException(`Series with ticker "${ticker}" not found`);
    }

    // Calculate aggregated stats
    let totalVolume = 0;
    let totalLiquidity = 0;
    let marketCount = 0;
    let contractCount = 0;

    for (const event of seriesData.events) {
      for (const market of event.markets) {
        marketCount++;
        totalVolume += parseFloat(market.totalVolume || '0');
        totalLiquidity += parseFloat(market.totalLiquidity || '0');
        contractCount += market.contracts.length;
      }
    }

    return {
      id: seriesData.id,
      ticker: seriesData.ticker,
      name: seriesData.name,
      description: seriesData.description,
      category: seriesData.category,
      metadata: seriesData.metadata,
      createdAt: seriesData.createdAt,
      updatedAt: seriesData.updatedAt,
      // Aggregated stats
      eventCount: seriesData.events.length,
      marketCount,
      contractCount,
      totalVolume: totalVolume.toFixed(2),
      totalLiquidity: totalLiquidity.toFixed(2),
      // Events with markets and contracts
      events: seriesData.events.map((event) => ({
        id: event.id,
        externalId: event.externalId,
        name: event.name,
        description: event.description,
        category: event.category,
        status: event.status,
        endDate: event.endDate,
        eventTicker: event.eventTicker,
        mutuallyExclusive: event.mutuallyExclusive,
        markets: event.markets.map((m) => ({
          id: m.id,
          externalId: m.externalId,
          name: m.name,
          question: m.question,
          status: m.status,
          ticker: m.ticker,
          totalVolume: m.totalVolume,
          totalLiquidity: m.totalLiquidity,
          contracts: m.contracts.map((c) => ({
            id: c.id,
            externalId: c.externalId,
            name: c.name,
            outcome: c.outcome,
            currentPrice: c.currentPrice,
            bidPrice: c.bidPrice,
            askPrice: c.askPrice,
            isWinner: c.isWinner,
          })),
        })),
      })),
    };
  }

  /**
   * Get series by ID
   */
  async findOne(id: string) {
    const seriesData = await this.db.query.series.findFirst({
      where: eq(schema.series.id, id),
      with: {
        events: {
          with: {
            markets: {
              with: {
                contracts: true,
              },
            },
          },
        },
      },
    });

    if (!seriesData) {
      throw new NotFoundException(`Series with ID "${id}" not found`);
    }

    // Reuse same formatting logic
    return this.formatSeriesResponse(seriesData);
  }

  /**
   * Format series response
   */
  private formatSeriesResponse(
    seriesData: typeof schema.series.$inferSelect & {
      events: Array<
        typeof schema.events.$inferSelect & {
          markets: Array<
            typeof schema.markets.$inferSelect & {
              contracts: Array<typeof schema.contracts.$inferSelect>;
            }
          >;
        }
      >;
    }
  ) {
    let totalVolume = 0;
    let totalLiquidity = 0;
    let marketCount = 0;
    let contractCount = 0;

    for (const event of seriesData.events) {
      for (const market of event.markets) {
        marketCount++;
        totalVolume += parseFloat(market.totalVolume || '0');
        totalLiquidity += parseFloat(market.totalLiquidity || '0');
        contractCount += market.contracts.length;
      }
    }

    return {
      id: seriesData.id,
      ticker: seriesData.ticker,
      name: seriesData.name,
      description: seriesData.description,
      category: seriesData.category,
      metadata: seriesData.metadata,
      createdAt: seriesData.createdAt,
      updatedAt: seriesData.updatedAt,
      eventCount: seriesData.events.length,
      marketCount,
      contractCount,
      totalVolume: totalVolume.toFixed(2),
      totalLiquidity: totalLiquidity.toFixed(2),
      events: seriesData.events.map((event) => ({
        id: event.id,
        externalId: event.externalId,
        name: event.name,
        status: event.status,
        endDate: event.endDate,
        eventTicker: event.eventTicker,
        marketCount: event.markets.length,
      })),
    };
  }

  /**
   * Get sort column
   */
  private getSortColumn(sort: string): PgColumn {
    switch (sort) {
      case 'name':
        return schema.series.name;
      case 'ticker':
        return schema.series.ticker;
      case 'createdAt':
      default:
        return schema.series.createdAt;
    }
  }
}

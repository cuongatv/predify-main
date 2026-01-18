import { Injectable, Inject, NotFoundException } from '@nestjs/common';
import { DATABASE_CONNECTION } from '../database';
import { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { eq, and, desc, asc, count, sum, sql } from 'drizzle-orm';
import * as schema from '../database/schema';
import { ListMarketsInput } from './dto/list-markets.dto';
import { MarketHistoryInput } from './dto/market-history.dto';

@Injectable()
export class MarketsService {
  constructor(
    @Inject(DATABASE_CONNECTION)
    private readonly db: PostgresJsDatabase<typeof schema>,
  ) {}

  async findAll(query: ListMarketsInput) {
    const { platform, category, status, limit, offset, sort, order } = query;

    // Build dynamic where conditions
    const conditions = [];
    if (platform) conditions.push(eq(schema.markets.platform, platform));
    if (category) conditions.push(eq(schema.markets.category, category));
    if (status) conditions.push(eq(schema.markets.status, status));

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    // Get sort column
    const sortColumn = this.getSortColumn(sort);
    const orderFn = order === 'desc' ? desc : asc;

    // Get markets with aggregated contract data
    const marketsWithStats = await this.db
      .select({
        id: schema.markets.id,
        externalId: schema.markets.externalId,
        platform: schema.markets.platform,
        name: schema.markets.name,
        description: schema.markets.description,
        category: schema.markets.category,
        status: schema.markets.status,
        endDate: schema.markets.endDate,
        createdAt: schema.markets.createdAt,
        updatedAt: schema.markets.updatedAt,
        contractCount: count(schema.contracts.id),
        totalVolume: sum(schema.contracts.volume),
      })
      .from(schema.markets)
      .leftJoin(
        schema.contracts,
        eq(schema.markets.id, schema.contracts.marketId),
      )
      .where(whereClause)
      .groupBy(schema.markets.id)
      .orderBy(orderFn(sortColumn))
      .limit(limit)
      .offset(offset);

    // Get total count for pagination
    const [countResult] = await this.db
      .select({ totalCount: count() })
      .from(schema.markets)
      .where(whereClause);

    const totalCount = Number(countResult?.totalCount || 0);

    return {
      data: marketsWithStats.map((market) => ({
        ...market,
        contractCount: Number(market.contractCount),
        totalVolume: market.totalVolume || '0',
      })),
      pagination: {
        total: totalCount,
        limit,
        offset,
        hasMore: offset + limit < totalCount,
      },
    };
  }

  async findOne(id: string) {
    const market = await this.db.query.markets.findFirst({
      where: eq(schema.markets.id, id),
      with: {
        contracts: true,
      },
    });

    if (!market) {
      throw new NotFoundException(`Market with ID "${id}" not found`);
    }

    // Calculate aggregated values
    const totalVolume = market.contracts.reduce(
      (sum, c) => sum + parseFloat(c.volume || '0'),
      0,
    );
    const totalLiquidity = market.contracts.reduce(
      (sum, c) => sum + parseFloat(c.liquidity || '0'),
      0,
    );

    return {
      ...market,
      totalVolume: totalVolume.toFixed(2),
      totalLiquidity: totalLiquidity.toFixed(2),
    };
  }

  async getHistory(marketId: string, query: MarketHistoryInput) {
    const { contractId, startDate, endDate, interval } = query;

    // First verify market exists
    const market = await this.db.query.markets.findFirst({
      where: eq(schema.markets.id, marketId),
      with: { contracts: true },
    });

    if (!market) {
      throw new NotFoundException(`Market with ID "${marketId}" not found`);
    }

    // Get contract IDs for this market (or specific contract)
    const contractIds = contractId
      ? [contractId]
      : market.contracts.map((c) => c.id);

    if (contractIds.length === 0) {
      return { marketId, interval, data: [] };
    }

    // Build date conditions
    const conditions = [
      sql`${schema.prices.contractId} IN (${sql.join(
        contractIds.map((id) => sql`${id}`),
        sql`, `,
      )})`,
    ];

    if (startDate) {
      conditions.push(sql`${schema.prices.timestamp} >= ${startDate}`);
    }
    if (endDate) {
      conditions.push(sql`${schema.prices.timestamp} <= ${endDate}`);
    }

    // Aggregate by interval
    const intervalMap = {
      '1h': sql`date_trunc('hour', ${schema.prices.timestamp})`,
      '1d': sql`date_trunc('day', ${schema.prices.timestamp})`,
      '1w': sql`date_trunc('week', ${schema.prices.timestamp})`,
    };

    const truncatedTimestamp = intervalMap[interval];

    const priceData = await this.db
      .select({
        timestamp: truncatedTimestamp,
        price: sql<string>`AVG(${schema.prices.price})::text`,
        volume: sql<string>`SUM(${schema.prices.volume})::text`,
      })
      .from(schema.prices)
      .where(and(...conditions))
      .groupBy(truncatedTimestamp)
      .orderBy(asc(truncatedTimestamp));

    return {
      marketId,
      contractId: contractId || null,
      interval,
      data: priceData.map((p) => ({
        timestamp: p.timestamp,
        price: p.price ? parseFloat(p.price).toFixed(4) : null,
        volume: p.volume ? parseFloat(p.volume).toFixed(2) : null,
      })),
    };
  }

  async getContracts(marketId: string) {
    const market = await this.db.query.markets.findFirst({
      where: eq(schema.markets.id, marketId),
    });

    if (!market) {
      throw new NotFoundException(`Market with ID "${marketId}" not found`);
    }

    const contracts = await this.db
      .select({
        id: schema.contracts.id,
        name: schema.contracts.name,
        currentPrice: schema.contracts.currentPrice,
        volume: schema.contracts.volume,
        liquidity: schema.contracts.liquidity,
        outcome: schema.contracts.outcome,
      })
      .from(schema.contracts)
      .where(eq(schema.contracts.marketId, marketId));

    return { marketId, contracts };
  }

  private getSortColumn(sort: string) {
    const sortMap: Record<string, typeof schema.markets.createdAt> = {
      createdAt: schema.markets.createdAt,
      endDate: schema.markets.endDate,
      name: schema.markets.name,
    };

    // For volume sorting, we use createdAt as fallback since volume is aggregated
    return sortMap[sort] || schema.markets.createdAt;
  }
}

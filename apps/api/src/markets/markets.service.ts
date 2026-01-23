import { Injectable, Inject, NotFoundException } from '@nestjs/common';
import { DATABASE_CONNECTION } from '../database';
import { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { eq, and, desc, asc, count, sum, sql, SQL } from 'drizzle-orm';
import * as schema from '../database/schema';
import { ListMarketsInput } from './dto/list-markets.dto';
import { MarketHistoryInput } from './dto/market-history.dto';

@Injectable()
export class MarketsService {
  constructor(
    @Inject(DATABASE_CONNECTION)
    private readonly db: PostgresJsDatabase<typeof schema>
  ) {}

  /**
   * List all markets with pagination and filters
   * Joins with events table for metadata (category, status, endDate)
   */
  async findAll(query: ListMarketsInput) {
    const { platform, category, status, limit, offset, sort, order } = query;

    // Build dynamic where conditions
    // Platform is on markets table, category/status are on events table
    const conditions: SQL[] = [];
    if (platform) conditions.push(eq(schema.markets.platform, platform));
    if (category) conditions.push(eq(schema.events.category, category));
    if (status) conditions.push(eq(schema.events.status, status));

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    // Get sort column - some fields are on events table now
    const sortColumn = this.getSortColumn(sort);
    const orderFn = order === 'desc' ? desc : asc;

    // Get markets with event data and aggregated contract stats
    const marketsWithStats = await this.db
      .select({
        // Market fields
        id: schema.markets.id,
        externalId: schema.markets.externalId,
        platform: schema.markets.platform,
        name: schema.markets.name,
        description: schema.markets.description,
        question: schema.markets.question,
        status: schema.markets.status,
        openTime: schema.markets.openTime,
        closeTime: schema.markets.closeTime,
        totalVolume: schema.markets.totalVolume,
        totalLiquidity: schema.markets.totalLiquidity,
        createdAt: schema.markets.createdAt,
        updatedAt: schema.markets.updatedAt,
        // Event fields
        eventId: schema.events.id,
        eventName: schema.events.name,
        eventCategory: schema.events.category,
        eventStatus: schema.events.status,
        eventEndDate: schema.events.endDate,
        eventSlug: schema.events.slug,
        eventTicker: schema.events.eventTicker,
        // Kalshi-specific
        ticker: schema.markets.ticker,
        marketType: schema.markets.marketType,
        // Polymarket-specific
        conditionId: schema.markets.conditionId,
        marketSlug: schema.markets.marketSlug,
        // Aggregated
        contractCount: count(schema.contracts.id),
      })
      .from(schema.markets)
      .innerJoin(schema.events, eq(schema.markets.eventId, schema.events.id))
      .leftJoin(schema.contracts, eq(schema.markets.id, schema.contracts.marketId))
      .where(whereClause)
      .groupBy(schema.markets.id, schema.events.id)
      .orderBy(orderFn(sortColumn))
      .limit(limit)
      .offset(offset);

    // Get total count for pagination
    const countQuery = this.db
      .select({ totalCount: count() })
      .from(schema.markets)
      .innerJoin(schema.events, eq(schema.markets.eventId, schema.events.id));

    if (whereClause) {
      countQuery.where(whereClause);
    }

    const [countResult] = await countQuery;
    const totalCount = Number(countResult?.totalCount || 0);

    return {
      data: marketsWithStats.map((market) => ({
        id: market.id,
        externalId: market.externalId,
        platform: market.platform,
        name: market.name,
        description: market.description,
        question: market.question,
        status: market.status,
        openTime: market.openTime,
        closeTime: market.closeTime,
        totalVolume: market.totalVolume || '0',
        totalLiquidity: market.totalLiquidity || '0',
        contractCount: Number(market.contractCount),
        createdAt: market.createdAt,
        updatedAt: market.updatedAt,
        // Event context
        event: {
          id: market.eventId,
          name: market.eventName,
          category: market.eventCategory,
          status: market.eventStatus,
          endDate: market.eventEndDate,
          slug: market.eventSlug,
          eventTicker: market.eventTicker,
        },
        // Platform-specific identifiers
        ticker: market.ticker,
        marketType: market.marketType,
        conditionId: market.conditionId,
        marketSlug: market.marketSlug,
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
   * Get market details with event context and all contracts
   */
  async findOne(id: string) {
    // Get market with event
    const market = await this.db.query.markets.findFirst({
      where: eq(schema.markets.id, id),
      with: {
        event: {
          with: {
            marketGroup: true,
            series: true,
          },
        },
        contracts: true,
      },
    });

    if (!market) {
      throw new NotFoundException(`Market with ID "${id}" not found`);
    }

    // Calculate aggregated values from contracts
    const totalVolume = market.contracts.reduce(
      (sum, c) => sum + parseFloat(c.volume || '0'),
      0
    );
    const totalLiquidity = market.contracts.reduce(
      (sum, c) => sum + parseFloat(c.liquidity || '0'),
      0
    );

    return {
      id: market.id,
      externalId: market.externalId,
      platform: market.platform,
      name: market.name,
      description: market.description,
      question: market.question,
      status: market.status,
      openTime: market.openTime,
      closeTime: market.closeTime,
      expirationTime: market.expirationTime,
      resolutionSource: market.resolutionSource,
      resolvedAt: market.resolvedAt,
      result: market.result,
      // Platform-specific
      ticker: market.ticker,
      marketType: market.marketType,
      conditionId: market.conditionId,
      marketSlug: market.marketSlug,
      // Aggregated
      totalVolume: totalVolume.toFixed(2),
      totalLiquidity: totalLiquidity.toFixed(2),
      tags: market.tags,
      metadata: market.metadata,
      createdAt: market.createdAt,
      updatedAt: market.updatedAt,
      // Event context
      event: market.event
        ? {
            id: market.event.id,
            externalId: market.event.externalId,
            platform: market.event.platform,
            name: market.event.name,
            description: market.event.description,
            category: market.event.category,
            status: market.event.status,
            startDate: market.event.startDate,
            endDate: market.event.endDate,
            slug: market.event.slug,
            eventTicker: market.event.eventTicker,
            seriesTicker: market.event.seriesTicker,
            mutuallyExclusive: market.event.mutuallyExclusive,
            // MarketGroup if linked
            marketGroup: market.event.marketGroup
              ? {
                  id: market.event.marketGroup.id,
                  name: market.event.marketGroup.name,
                  slug: market.event.marketGroup.slug,
                }
              : null,
            // Series for Kalshi
            series: market.event.series
              ? {
                  id: market.event.series.id,
                  ticker: market.event.series.ticker,
                  name: market.event.series.name,
                }
              : null,
          }
        : null,
      // Contracts with all fields
      contracts: market.contracts.map((c) => ({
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
        metadata: c.metadata,
      })),
    };
  }

  /**
   * Get contracts for a specific market with all platform-specific fields
   */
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
        externalId: schema.contracts.externalId,
        platform: schema.contracts.platform,
        name: schema.contracts.name,
        outcome: schema.contracts.outcome,
        currentPrice: schema.contracts.currentPrice,
        bidPrice: schema.contracts.bidPrice,
        askPrice: schema.contracts.askPrice,
        volume: schema.contracts.volume,
        liquidity: schema.contracts.liquidity,
        tokenId: schema.contracts.tokenId,
        clobTokenId: schema.contracts.clobTokenId,
        isWinner: schema.contracts.isWinner,
        metadata: schema.contracts.metadata,
        createdAt: schema.contracts.createdAt,
        updatedAt: schema.contracts.updatedAt,
      })
      .from(schema.contracts)
      .where(eq(schema.contracts.marketId, marketId));

    return {
      marketId,
      marketName: market.name,
      platform: market.platform,
      contracts: contracts.map((c) => ({
        ...c,
        // Ensure numeric types are properly formatted
        currentPrice: c.currentPrice || '0',
        bidPrice: c.bidPrice || null,
        askPrice: c.askPrice || null,
        volume: c.volume || '0',
        liquidity: c.liquidity || '0',
      })),
    };
  }

  /**
   * Get historical price data for charts
   * Includes bidPrice and askPrice for Kalshi markets
   */
  async getHistory(marketId: string, query: MarketHistoryInput) {
    const { contractId, startDate, endDate, interval } = query;

    // First verify market exists and get contracts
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
      return {
        marketId,
        marketName: market.name,
        platform: market.platform,
        interval,
        data: [],
      };
    }

    // Build date conditions
    const conditions: SQL[] = [
      sql`${schema.prices.contractId} IN (${sql.join(
        contractIds.map((id) => sql`${id}`),
        sql`, `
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

    // Query with bid/ask prices
    const priceData = await this.db
      .select({
        timestamp: truncatedTimestamp,
        contractId: schema.prices.contractId,
        price: sql<string>`AVG(${schema.prices.price})::text`,
        bidPrice: sql<string>`AVG(${schema.prices.bidPrice})::text`,
        askPrice: sql<string>`AVG(${schema.prices.askPrice})::text`,
        volume: sql<string>`SUM(${schema.prices.volume})::text`,
      })
      .from(schema.prices)
      .where(and(...conditions))
      .groupBy(truncatedTimestamp, schema.prices.contractId)
      .orderBy(asc(truncatedTimestamp));

    // Get contract info for mapping
    const contractMap = new Map(
      market.contracts.map((c) => [c.id, { name: c.name, outcome: c.outcome }])
    );

    return {
      marketId,
      marketName: market.name,
      platform: market.platform,
      contractId: contractId || null,
      interval,
      data: priceData.map((p) => {
        const contractInfo = contractMap.get(p.contractId as string);
        return {
          timestamp: p.timestamp,
          contractId: p.contractId,
          contractName: contractInfo?.name || null,
          outcome: contractInfo?.outcome || null,
          price: p.price ? parseFloat(p.price).toFixed(4) : null,
          bidPrice: p.bidPrice ? parseFloat(p.bidPrice).toFixed(4) : null,
          askPrice: p.askPrice ? parseFloat(p.askPrice).toFixed(4) : null,
          volume: p.volume ? parseFloat(p.volume).toFixed(2) : null,
        };
      }),
    };
  }

  /**
   * Get sort column - handles fields that may be on markets or events table
   */
  private getSortColumn(sort: string) {
    const sortMap: Record<string, SQL | typeof schema.markets.createdAt> = {
      createdAt: schema.markets.createdAt,
      name: schema.markets.name,
      volume: schema.markets.totalVolume,
      // endDate is now on events table
      endDate: schema.events.endDate,
    };

    return sortMap[sort] || schema.markets.createdAt;
  }
}

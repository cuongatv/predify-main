import { Injectable, Inject, NotFoundException } from '@nestjs/common';
import { DATABASE_CONNECTION } from '../database';
import { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { eq, and, desc, asc, count, sql, SQL } from 'drizzle-orm';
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
   * NOTE: Outcome data is now stored directly on markets, not in contracts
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

    // Get markets with event data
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
        // Outcome data (stored on market)
        outcomes: schema.markets.outcomes,
        outcomePrices: schema.markets.outcomePrices,
        yesBid: schema.markets.yesBid,
        yesAsk: schema.markets.yesAsk,
        noBid: schema.markets.noBid,
        noAsk: schema.markets.noAsk,
        yesSubTitle: schema.markets.yesSubTitle,
        noSubTitle: schema.markets.noSubTitle,
        lastPrice: schema.markets.lastPrice,
        bestBid: schema.markets.bestBid,
        bestAsk: schema.markets.bestAsk,
      })
      .from(schema.markets)
      .innerJoin(schema.events, eq(schema.markets.eventId, schema.events.id))
      .where(whereClause)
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
        // Outcome data (Polymarket)
        outcomes: market.outcomes,
        outcomePrices: market.outcomePrices,
        // Outcome data (Kalshi)
        yesBid: market.yesBid,
        yesAsk: market.yesAsk,
        noBid: market.noBid,
        noAsk: market.noAsk,
        yesSubTitle: market.yesSubTitle,
        noSubTitle: market.noSubTitle,
        // Common price data
        lastPrice: market.lastPrice,
        bestBid: market.bestBid,
        bestAsk: market.bestAsk,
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
   * Get market details with event context
   * NOTE: Outcome data is stored directly on market, not in contracts
   */
  async findOne(id: string) {
    // Get market with event
    const market = await this.db.query.markets.findFirst({
      where: eq(schema.markets.id, id),
      with: {
        event: {
          with: {
            eventGroup: true,
            series: true,
          },
        },
      },
    });

    if (!market) {
      throw new NotFoundException(`Market with ID "${id}" not found`);
    }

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
      // Platform-specific identifiers
      ticker: market.ticker,
      marketType: market.marketType,
      conditionId: market.conditionId,
      marketSlug: market.marketSlug,
      // Polymarket outcome data
      outcomes: market.outcomes,
      outcomePrices: market.outcomePrices,
      clobTokenIds: market.clobTokenIds,
      // Kalshi outcome data
      yesBid: market.yesBid,
      yesAsk: market.yesAsk,
      noBid: market.noBid,
      noAsk: market.noAsk,
      yesSubTitle: market.yesSubTitle,
      noSubTitle: market.noSubTitle,
      // Common price data
      lastPrice: market.lastPrice,
      bestBid: market.bestBid,
      bestAsk: market.bestAsk,
      // Aggregated data
      totalVolume: market.totalVolume || '0',
      totalLiquidity: market.totalLiquidity || '0',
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
            // EventGroup if linked
            eventGroup: market.event.eventGroup
              ? {
                  id: market.event.eventGroup.id,
                  name: market.event.eventGroup.name,
                  slug: market.event.eventGroup.slug,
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
    };
  }

  /**
   * Get outcomes for a specific market
   * Returns outcome data based on platform (Polymarket arrays or Kalshi yes/no)
   */
  async getOutcomes(marketId: string) {
    const market = await this.db.query.markets.findFirst({
      where: eq(schema.markets.id, marketId),
    });

    if (!market) {
      throw new NotFoundException(`Market with ID "${marketId}" not found`);
    }

    if (market.platform === 'polymarket') {
      // Polymarket: outcomes and outcomePrices are arrays
      const outcomes = (market.outcomes as string[]) || [];
      const prices = (market.outcomePrices as number[]) || [];
      const tokenIds = (market.clobTokenIds as string[]) || [];

      return {
        marketId,
        marketName: market.name,
        platform: market.platform,
        outcomes: outcomes.map((outcome, idx) => ({
          name: outcome,
          price: prices[idx] ?? null,
          clobTokenId: tokenIds[idx] ?? null,
        })),
      };
    } else {
      // Kalshi: binary yes/no
      return {
        marketId,
        marketName: market.name,
        platform: market.platform,
        outcomes: [
          {
            name: market.yesSubTitle || 'Yes',
            price: market.yesBid && market.yesAsk
              ? (parseFloat(market.yesBid) + parseFloat(market.yesAsk)) / 2
              : null,
            bidPrice: market.yesBid ? parseFloat(market.yesBid) : null,
            askPrice: market.yesAsk ? parseFloat(market.yesAsk) : null,
          },
          {
            name: market.noSubTitle || 'No',
            price: market.noBid && market.noAsk
              ? (parseFloat(market.noBid) + parseFloat(market.noAsk)) / 2
              : null,
            bidPrice: market.noBid ? parseFloat(market.noBid) : null,
            askPrice: market.noAsk ? parseFloat(market.noAsk) : null,
          },
        ],
      };
    }
  }

  /**
   * Get historical price data for charts
   * NOTE: Price history implementation is deferred - using contracts/prices tables for now
   * This will be updated when market-level price history is implemented
   */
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
    // NOTE: Using legacy contracts table until price history is implemented at market level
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
    switch (sort) {
      case 'name':
        return schema.markets.name;
      case 'volume':
        return schema.markets.totalVolume;
      case 'endDate':
        return schema.events.endDate;
      case 'createdAt':
      default:
        return schema.markets.createdAt;
    }
  }
}

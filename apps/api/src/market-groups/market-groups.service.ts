import { Injectable, Inject, NotFoundException } from '@nestjs/common';
import { DATABASE_CONNECTION } from '../database';
import { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { eq, desc, asc, count, sql, SQL, and } from 'drizzle-orm';
import * as schema from '../database/schema';

export interface ListMarketGroupsInput {
  category?: string;
  limit: number;
  offset: number;
  sort: string;
  order: 'asc' | 'desc';
}

@Injectable()
export class MarketGroupsService {
  constructor(
    @Inject(DATABASE_CONNECTION)
    private readonly db: PostgresJsDatabase<typeof schema>
  ) {}

  /**
   * List all market groups with pagination
   */
  async findAll(query: ListMarketGroupsInput) {
    const { category, limit, offset, sort, order } = query;

    // Build where conditions
    const conditions: SQL[] = [];
    if (category) conditions.push(eq(schema.marketGroups.category, category));

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    // Get sort column
    const sortColumn = this.getSortColumn(sort);
    const orderFn = order === 'desc' ? desc : asc;

    // Get market groups with linked events count
    const groupsWithStats = await this.db
      .select({
        id: schema.marketGroups.id,
        name: schema.marketGroups.name,
        description: schema.marketGroups.description,
        category: schema.marketGroups.category,
        slug: schema.marketGroups.slug,
        matchConfidence: schema.marketGroups.matchConfidence,
        isManualMatch: schema.marketGroups.isManualMatch,
        metadata: schema.marketGroups.metadata,
        createdAt: schema.marketGroups.createdAt,
        updatedAt: schema.marketGroups.updatedAt,
        eventCount: count(schema.events.id),
      })
      .from(schema.marketGroups)
      .leftJoin(schema.events, eq(schema.marketGroups.id, schema.events.marketGroupId))
      .where(whereClause)
      .groupBy(schema.marketGroups.id)
      .orderBy(orderFn(sortColumn))
      .limit(limit)
      .offset(offset);

    // Get total count
    const countQuery = this.db
      .select({ totalCount: count() })
      .from(schema.marketGroups);

    if (whereClause) {
      countQuery.where(whereClause);
    }

    const [countResult] = await countQuery;
    const totalCount = Number(countResult?.totalCount || 0);

    // For each group, get platform breakdown
    const groupsWithPlatforms = await Promise.all(
      groupsWithStats.map(async (group) => {
        const platformCounts = await this.db
          .select({
            platform: schema.events.platform,
            count: count(),
          })
          .from(schema.events)
          .where(eq(schema.events.marketGroupId, group.id))
          .groupBy(schema.events.platform);

        const platforms = platformCounts.map((p) => ({
          platform: p.platform,
          eventCount: Number(p.count),
        }));

        return {
          ...group,
          eventCount: Number(group.eventCount),
          platforms,
        };
      })
    );

    return {
      data: groupsWithPlatforms,
      pagination: {
        total: totalCount,
        limit,
        offset,
        hasMore: offset + limit < totalCount,
      },
    };
  }

  /**
   * Get market group detail with all linked events
   */
  async findOne(id: string) {
    const group = await this.db.query.marketGroups.findFirst({
      where: eq(schema.marketGroups.id, id),
      with: {
        events: {
          with: {
            series: true,
            markets: {
              with: {
                contracts: true,
              },
            },
          },
        },
      },
    });

    if (!group) {
      throw new NotFoundException(`MarketGroup with ID "${id}" not found`);
    }

    // Calculate aggregated stats across all events
    let totalVolume = 0;
    let totalLiquidity = 0;
    let marketCount = 0;
    let contractCount = 0;

    for (const event of group.events) {
      for (const market of event.markets) {
        marketCount++;
        totalVolume += parseFloat(market.totalVolume || '0');
        totalLiquidity += parseFloat(market.totalLiquidity || '0');
        contractCount += market.contracts.length;
      }
    }

    // Get platform breakdown
    const platformMap = new Map<string, { eventCount: number; marketCount: number }>();
    for (const event of group.events) {
      const current = platformMap.get(event.platform) || { eventCount: 0, marketCount: 0 };
      current.eventCount++;
      current.marketCount += event.markets.length;
      platformMap.set(event.platform, current);
    }

    const platforms = Array.from(platformMap.entries()).map(([platform, stats]) => ({
      platform,
      ...stats,
    }));

    // Build outcome comparison (group contracts by outcome across platforms)
    const outcomeMap = new Map<
      string,
      Array<{
        platform: string;
        contractId: string;
        currentPrice: string | null;
        bidPrice: string | null;
        askPrice: string | null;
      }>
    >();

    for (const event of group.events) {
      for (const market of event.markets) {
        for (const contract of market.contracts) {
          const outcome = contract.outcome || contract.name;
          const existing = outcomeMap.get(outcome) || [];
          existing.push({
            platform: event.platform,
            contractId: contract.id,
            currentPrice: contract.currentPrice,
            bidPrice: contract.bidPrice,
            askPrice: contract.askPrice,
          });
          outcomeMap.set(outcome, existing);
        }
      }
    }

    const outcomeComparison = Array.from(outcomeMap.entries()).map(
      ([outcome, contracts]) => ({
        outcome,
        contracts,
      })
    );

    return {
      id: group.id,
      name: group.name,
      description: group.description,
      category: group.category,
      slug: group.slug,
      matchConfidence: group.matchConfidence,
      isManualMatch: group.isManualMatch,
      metadata: group.metadata,
      createdAt: group.createdAt,
      updatedAt: group.updatedAt,
      // Aggregated stats
      eventCount: group.events.length,
      marketCount,
      contractCount,
      totalVolume: totalVolume.toFixed(2),
      totalLiquidity: totalLiquidity.toFixed(2),
      platforms,
      outcomeComparison,
      // Events with full detail
      events: group.events.map((event) => ({
        id: event.id,
        externalId: event.externalId,
        platform: event.platform,
        name: event.name,
        description: event.description,
        category: event.category,
        status: event.status,
        endDate: event.endDate,
        slug: event.slug,
        eventTicker: event.eventTicker,
        series: event.series
          ? {
              id: event.series.id,
              ticker: event.series.ticker,
              name: event.series.name,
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
   * Get sort column
   */
  private getSortColumn(sort: string) {
    const sortMap: Record<string, typeof schema.marketGroups.createdAt> = {
      createdAt: schema.marketGroups.createdAt,
      name: schema.marketGroups.name,
    };

    return sortMap[sort] || schema.marketGroups.createdAt;
  }

  /**
   * Create a new market group
   */
  async create(data: {
    name: string;
    description?: string;
    category?: string;
    matchConfidence?: number;
    isManualMatch?: boolean;
  }): Promise<string> {
    const [group] = await this.db
      .insert(schema.marketGroups)
      .values({
        name: data.name,
        description: data.description,
        category: data.category,
        matchConfidence: data.matchConfidence?.toFixed(4),
        isManualMatch: data.isManualMatch ?? false,
      })
      .returning({ id: schema.marketGroups.id });

    return group.id;
  }

  /**
   * Link an event to a market group
   */
  async linkEvent(groupId: string, eventId: string): Promise<void> {
    // Verify group exists
    const group = await this.db.query.marketGroups.findFirst({
      where: eq(schema.marketGroups.id, groupId),
    });

    if (!group) {
      throw new NotFoundException(`MarketGroup with ID "${groupId}" not found`);
    }

    // Update event's marketGroupId
    await this.db
      .update(schema.events)
      .set({
        marketGroupId: groupId,
        updatedAt: new Date(),
      })
      .where(eq(schema.events.id, eventId));
  }

  /**
   * Unlink an event from its market group
   */
  async unlinkEvent(eventId: string): Promise<void> {
    await this.db
      .update(schema.events)
      .set({
        marketGroupId: null,
        updatedAt: new Date(),
      })
      .where(eq(schema.events.id, eventId));
  }

  /**
   * Delete a market group (events become unlinked due to SET NULL)
   */
  async delete(groupId: string): Promise<void> {
    const result = await this.db
      .delete(schema.marketGroups)
      .where(eq(schema.marketGroups.id, groupId))
      .returning({ id: schema.marketGroups.id });

    if (result.length === 0) {
      throw new NotFoundException(`MarketGroup with ID "${groupId}" not found`);
    }
  }
}

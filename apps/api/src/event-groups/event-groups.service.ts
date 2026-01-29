import { Injectable, Inject, NotFoundException } from '@nestjs/common';
import { DATABASE_CONNECTION } from '../database';
import { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { eq, desc, asc, count, sql, SQL, and } from 'drizzle-orm';
import * as schema from '../database/schema';
import { ListEventGroupsInput } from './dto/list-event-groups.dto';

@Injectable()
export class EventGroupsService {
  constructor(
    @Inject(DATABASE_CONNECTION)
    private readonly db: PostgresJsDatabase<typeof schema>
  ) {}

  /**
   * List all event groups with pagination
   */
  async findAll(query: ListEventGroupsInput) {
    const { category, limit, offset, sort, order } = query;

    // Build where conditions
    const conditions: SQL[] = [];
    if (category) conditions.push(eq(schema.eventGroups.category, category));

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const orderFn = order === 'desc' ? desc : asc;

    // Aggregate volume from markets via events
    const totalVolumeSql = sql<string>`coalesce(sum(${schema.markets.totalVolume}), 0)`;

    // Get event groups with linked events count and aggregated volume
    const groupsWithStats = await this.db
      .select({
        id: schema.eventGroups.id,
        name: schema.eventGroups.name,
        description: schema.eventGroups.description,
        category: schema.eventGroups.category,
        slug: schema.eventGroups.slug,
        matchConfidence: schema.eventGroups.matchConfidence,
        isManualMatch: schema.eventGroups.isManualMatch,
        metadata: schema.eventGroups.metadata,
        createdAt: schema.eventGroups.createdAt,
        updatedAt: schema.eventGroups.updatedAt,
        eventCount: count(schema.events.id),
        totalVolumeAgg: totalVolumeSql.as('total_volume_agg'),
      })
      .from(schema.eventGroups)
      .leftJoin(
        schema.events,
        eq(schema.eventGroups.id, schema.events.eventGroupId)
      )
      .leftJoin(schema.markets, eq(schema.events.id, schema.markets.eventId))
      .where(whereClause)
      .groupBy(schema.eventGroups.id)
      .orderBy(orderFn(this.getSortColumn(sort, totalVolumeSql)))
      .limit(limit)
      .offset(offset);

    // Get total count
    const countQuery = this.db
      .select({ totalCount: count() })
      .from(schema.eventGroups);

    if (whereClause) {
      countQuery.where(whereClause);
    }

    const [countResult] = await countQuery;
    const totalCount = Number(countResult?.totalCount || 0);

    // For each group, get platform breakdown and markets
    const groupsWithPlatformsAndMarkets = await Promise.all(
      groupsWithStats.map(async (group) => {
        // Get platform counts
        const platformCounts = await this.db
          .select({
            platform: schema.events.platform,
            count: count(),
          })
          .from(schema.events)
          .where(eq(schema.events.eventGroupId, group.id))
          .groupBy(schema.events.platform);

        const platforms = platformCounts.map((p) => ({
          platform: p.platform,
          eventCount: Number(p.count),
        }));

        // Get markets for this group (via events)
        const markets = await this.db
          .select({
            id: schema.markets.id,
            name: schema.markets.name,
            platform: schema.markets.platform,
            totalVolume: schema.markets.totalVolume,
            totalLiquidity: schema.markets.totalLiquidity,
          })
          .from(schema.markets)
          .innerJoin(schema.events, eq(schema.markets.eventId, schema.events.id))
          .where(eq(schema.events.eventGroupId, group.id));

        // Calculate aggregated totals
        let totalVolume = 0;
        let totalLiquidity = 0;
        for (const market of markets) {
          totalVolume += parseFloat(market.totalVolume || '0');
          totalLiquidity += parseFloat(market.totalLiquidity || '0');
        }

        return {
          ...group,
          eventCount: Number(group.eventCount),
          marketCount: markets.length,
          totalVolume: totalVolume.toFixed(2),
          totalLiquidity: totalLiquidity.toFixed(2),
          platforms,
          markets,
        };
      })
    );

    return {
      data: groupsWithPlatformsAndMarkets,
      pagination: {
        total: totalCount,
        limit,
        offset,
        hasMore: offset + limit < totalCount,
      },
    };
  }

  /**
   * Get event group detail with all linked events and markets
   * NOTE: Using market-level outcome data instead of contracts
   */
  async findOne(id: string) {
    const group = await this.db.query.eventGroups.findFirst({
      where: eq(schema.eventGroups.id, id),
      with: {
        events: {
          with: {
            series: true,
            markets: true,
          },
        },
      },
    });

    if (!group) {
      throw new NotFoundException(`EventGroup with ID "${id}" not found`);
    }

    // Calculate aggregated stats across all events
    let totalVolume = 0;
    let totalLiquidity = 0;
    let marketCount = 0;

    for (const event of group.events) {
      for (const market of event.markets) {
        marketCount++;
        totalVolume += parseFloat(market.totalVolume || '0');
        totalLiquidity += parseFloat(market.totalLiquidity || '0');
      }
    }

    // Get platform breakdown
    const platformMap = new Map<
      string,
      { eventCount: number; marketCount: number }
    >();
    for (const event of group.events) {
      const current = platformMap.get(event.platform) || {
        eventCount: 0,
        marketCount: 0,
      };
      current.eventCount++;
      current.marketCount += event.markets.length;
      platformMap.set(event.platform, current);
    }

    const platforms = Array.from(platformMap.entries()).map(
      ([platform, stats]) => ({
        platform,
        ...stats,
      })
    );

    // Build outcome comparison from market-level data
    const outcomeComparison = this.buildOutcomeComparison(group.events);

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
      })),
    };
  }

  /**
   * Build outcome comparison from market-level data across platforms
   */
  private buildOutcomeComparison(
    events: Array<{
      platform: string;
      markets: Array<{
        id: string;
        outcomes: unknown;
        outcomePrices: unknown;
        yesBid: string | null;
        yesAsk: string | null;
        noBid: string | null;
        noAsk: string | null;
        yesSubTitle: string | null;
        noSubTitle: string | null;
      }>;
    }>
  ) {
    const outcomeMap = new Map<
      string,
      Array<{
        platform: string;
        marketId: string;
        price: number | null;
        bidPrice: number | null;
        askPrice: number | null;
      }>
    >();

    for (const event of events) {
      for (const market of event.markets) {
        if (event.platform === 'polymarket') {
          // Polymarket: outcomes and outcomePrices are arrays
          const outcomes = (market.outcomes as string[]) || [];
          const prices = (market.outcomePrices as number[]) || [];

          outcomes.forEach((outcome, idx) => {
            const existing = outcomeMap.get(outcome) || [];
            existing.push({
              platform: 'polymarket',
              marketId: market.id,
              price: prices[idx] ?? null,
              bidPrice: null,
              askPrice: null,
            });
            outcomeMap.set(outcome, existing);
          });
        } else if (event.platform === 'kalshi') {
          // Kalshi: binary yes/no with bid/ask
          const yesOutcome = market.yesSubTitle || 'Yes';
          const noOutcome = market.noSubTitle || 'No';

          // Yes outcome
          const yesExisting = outcomeMap.get(yesOutcome) || [];
          yesExisting.push({
            platform: 'kalshi',
            marketId: market.id,
            price: market.yesBid
              ? (parseFloat(market.yesBid) + parseFloat(market.yesAsk || '0')) /
                2
              : null,
            bidPrice: market.yesBid ? parseFloat(market.yesBid) : null,
            askPrice: market.yesAsk ? parseFloat(market.yesAsk) : null,
          });
          outcomeMap.set(yesOutcome, yesExisting);

          // No outcome
          const noExisting = outcomeMap.get(noOutcome) || [];
          noExisting.push({
            platform: 'kalshi',
            marketId: market.id,
            price: market.noBid
              ? (parseFloat(market.noBid) + parseFloat(market.noAsk || '0')) / 2
              : null,
            bidPrice: market.noBid ? parseFloat(market.noBid) : null,
            askPrice: market.noAsk ? parseFloat(market.noAsk) : null,
          });
          outcomeMap.set(noOutcome, noExisting);
        }
      }
    }

    return Array.from(outcomeMap.entries()).map(([outcome, prices]) => ({
      outcome,
      prices,
    }));
  }

  /**
   * Get sort column
   */
  private getSortColumn(sort: string, totalVolumeAgg?: SQL) {
    switch (sort) {
      case 'volume':
        return totalVolumeAgg ?? schema.eventGroups.createdAt;
      case 'name':
        return schema.eventGroups.name;
      case 'createdAt':
      default:
        return schema.eventGroups.createdAt;
    }
  }

  /**
   * Create a new event group
   */
  async create(data: {
    name: string;
    description?: string;
    category?: string;
    matchConfidence?: number;
    isManualMatch?: boolean;
  }): Promise<string> {
    const [group] = await this.db
      .insert(schema.eventGroups)
      .values({
        name: data.name,
        description: data.description,
        category: data.category,
        matchConfidence: data.matchConfidence?.toFixed(4),
        isManualMatch: data.isManualMatch ?? false,
      })
      .returning({ id: schema.eventGroups.id });

    return group.id;
  }

  /**
   * Link an event to an event group
   */
  async linkEvent(groupId: string, eventId: string): Promise<void> {
    // Verify group exists
    const group = await this.db.query.eventGroups.findFirst({
      where: eq(schema.eventGroups.id, groupId),
    });

    if (!group) {
      throw new NotFoundException(`EventGroup with ID "${groupId}" not found`);
    }

    // Update event's eventGroupId
    await this.db
      .update(schema.events)
      .set({
        eventGroupId: groupId,
        updatedAt: new Date(),
      })
      .where(eq(schema.events.id, eventId));
  }

  /**
   * Unlink an event from its event group
   */
  async unlinkEvent(eventId: string): Promise<void> {
    await this.db
      .update(schema.events)
      .set({
        eventGroupId: null,
        updatedAt: new Date(),
      })
      .where(eq(schema.events.id, eventId));
  }

  /**
   * Delete an event group (events become unlinked due to SET NULL)
   */
  async delete(groupId: string): Promise<void> {
    const result = await this.db
      .delete(schema.eventGroups)
      .where(eq(schema.eventGroups.id, groupId))
      .returning({ id: schema.eventGroups.id });

    if (result.length === 0) {
      throw new NotFoundException(`EventGroup with ID "${groupId}" not found`);
    }
  }

  /**
   * Merge two event groups - move all events from source to target
   */
  async mergeGroups(targetGroupId: string, sourceGroupId: string): Promise<void> {
    // Verify both groups exist
    const [targetGroup, sourceGroup] = await Promise.all([
      this.db.query.eventGroups.findFirst({
        where: eq(schema.eventGroups.id, targetGroupId),
      }),
      this.db.query.eventGroups.findFirst({
        where: eq(schema.eventGroups.id, sourceGroupId),
      }),
    ]);

    if (!targetGroup) {
      throw new NotFoundException(`Target EventGroup with ID "${targetGroupId}" not found`);
    }
    if (!sourceGroup) {
      throw new NotFoundException(`Source EventGroup with ID "${sourceGroupId}" not found`);
    }

    // Move all events from source to target
    await this.db
      .update(schema.events)
      .set({
        eventGroupId: targetGroupId,
        updatedAt: new Date(),
      })
      .where(eq(schema.events.eventGroupId, sourceGroupId));

    // Delete the now-empty source group
    await this.db
      .delete(schema.eventGroups)
      .where(eq(schema.eventGroups.id, sourceGroupId));
  }
}

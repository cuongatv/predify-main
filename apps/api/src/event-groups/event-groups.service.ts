import { Injectable, Inject, NotFoundException } from '@nestjs/common';
import { DATABASE_CONNECTION } from '../database';
import { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { eq, desc, asc, count, sql, SQL, and, ilike, isNotNull, isNull, gt, or, inArray } from 'drizzle-orm';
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
    const { category, platform, status, search, limit, offset, sort, order } = query;

    // Build where conditions
    const conditions: SQL[] = [];
    if (category) conditions.push(eq(schema.eventGroups.category, category));
    if (platform && platform !== 'all') conditions.push(eq(schema.events.platform, platform));
    if (status && status !== 'all') conditions.push(eq(schema.markets.status, status));
    if (status === 'active') {
      conditions.push(or(isNull(schema.events.endDate), gt(schema.events.endDate, sql`now()`))!);
      conditions.push(sql`${schema.markets.status} != 'closed'`);
    }
    if (search) conditions.push(ilike(schema.eventGroups.name, `%${search}%`));

    conditions.push(or(gt(schema.markets.totalVolume, '0'), gt(schema.markets.totalLiquidity, '0'))!);
    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const orderFn = order === 'desc' ? desc : asc;

    // Aggregate volume, liquidity, and end date from markets via events
    const totalVolumeSql = sql<string>`coalesce(sum(${schema.markets.totalVolume}), 0)`;
    const volume24hSql = sql<string>`coalesce(sum(${schema.markets.volume24h}), 0)`;
    const volume1wSql = sql<string>`coalesce(sum(${schema.markets.volume1w}), 0)`;
    const volume1mSql = sql<string>`coalesce(sum(${schema.markets.volume1m}), 0)`;
    const totalLiquiditySql = sql<string>`coalesce(sum(${schema.markets.totalLiquidity}), 0)`;
    const maxEndDateSql = sql<string>`max(${schema.events.endDate})`;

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
        totalLiquidityAgg: totalLiquiditySql.as('total_liquidity_agg'),
        endDate: maxEndDateSql.as('end_date'),
        icon: sql<string>`(SELECT icon FROM events WHERE event_group_id = ${schema.eventGroups.id} AND icon IS NOT NULL LIMIT 1)`.as('icon'),
      })
      .from(schema.eventGroups)
      .leftJoin(
        schema.events,
        eq(schema.eventGroups.id, schema.events.eventGroupId)
      )
      .leftJoin(schema.markets, eq(schema.events.id, schema.markets.eventId))
      .where(whereClause)
      .groupBy(schema.eventGroups.id)
      .orderBy(orderFn(this.getSortColumn(sort, totalVolumeSql, volume24hSql, volume1wSql, volume1mSql, totalLiquiditySql, maxEndDateSql)))
      .limit(limit)
      .offset(offset);

    // Get total count (needs same joins when filtering by platform/status)
    const countBaseQuery = this.db
      .select({ totalCount: sql<number>`count(distinct ${schema.eventGroups.id})` })
      .from(schema.eventGroups)
      .leftJoin(schema.events, eq(schema.eventGroups.id, schema.events.eventGroupId))
      .leftJoin(schema.markets, eq(schema.events.id, schema.markets.eventId));

    if (whereClause) {
      countBaseQuery.where(whereClause);
    }

    const [countResult] = await countBaseQuery;
    const totalCount = Number(countResult?.totalCount || 0);

    // Bulk-fetch platform breakdown and markets for all groups in 2 queries
    // instead of N*2 queries (N+1 fix)
    const groupIds = groupsWithStats.map((g) => g.id);

    const [allPlatformCounts, allMarkets] =
      groupIds.length > 0
        ? await Promise.all([
            // Query 1: platform event counts for all returned groups
            this.db
              .select({
                eventGroupId: schema.events.eventGroupId,
                platform: schema.events.platform,
                count: count(),
              })
              .from(schema.events)
              .where(inArray(schema.events.eventGroupId, groupIds))
              .groupBy(schema.events.eventGroupId, schema.events.platform),

            // Query 2: markets for all returned groups
            this.db
              .select({
                eventGroupId: schema.events.eventGroupId,
                id: schema.markets.id,
                name: schema.markets.name,
                platform: schema.markets.platform,
                totalVolume: schema.markets.totalVolume,
                volume24h: schema.markets.volume24h,
                volume1w: schema.markets.volume1w,
                volume1m: schema.markets.volume1m,
                totalLiquidity: schema.markets.totalLiquidity,
                icon: schema.markets.icon,
                outcomes: schema.markets.outcomes,
                outcomePrices: schema.markets.outcomePrices,
                yesBid: schema.markets.yesBid,
                yesAsk: schema.markets.yesAsk,
                noBid: schema.markets.noBid,
                noAsk: schema.markets.noAsk,
              })
              .from(schema.markets)
              .innerJoin(
                schema.events,
                eq(schema.markets.eventId, schema.events.id)
              )
              .where(inArray(schema.events.eventGroupId, groupIds))
              .orderBy(desc(schema.markets.totalLiquidity)),
          ])
        : [[], []];

    // Index by group ID for O(1) lookup during assembly
    const platformsByGroup = new Map<
      string,
      Array<{ platform: string; eventCount: number }>
    >();
    for (const row of allPlatformCounts) {
      const gid = row.eventGroupId!;
      if (!platformsByGroup.has(gid)) platformsByGroup.set(gid, []);
      platformsByGroup
        .get(gid)!
        .push({ platform: row.platform, eventCount: Number(row.count) });
    }

    type MarketRow = (typeof allMarkets)[number];
    const marketsByGroup = new Map<string, MarketRow[]>();
    for (const market of allMarkets) {
      const gid = market.eventGroupId!;
      if (!marketsByGroup.has(gid)) marketsByGroup.set(gid, []);
      marketsByGroup.get(gid)!.push(market);
    }

    // Assemble final response — same shape as before, zero extra queries
    const groupsWithPlatformsAndMarkets = groupsWithStats.map((group) => {
      const platforms = platformsByGroup.get(group.id) ?? [];
      const markets = marketsByGroup.get(group.id) ?? [];

      let totalVolume = 0;
      let totalVolume24h = 0;
      let totalVolume1w = 0;
      let totalVolume1m = 0;
      let totalLiquidity = 0;
      for (const market of markets) {
        totalVolume += parseFloat(market.totalVolume || '0');
        totalVolume24h += parseFloat(market.volume24h || '0');
        totalVolume1w += parseFloat(market.volume1w || '0');
        totalVolume1m += parseFloat(market.volume1m || '0');
        totalLiquidity += parseFloat(market.totalLiquidity || '0');
      }

      const marketsWithOutcome = markets.map((market) => ({
        ...market,
        topOutcome: this.computeTopOutcome([market]),
      }));

      return {
        ...group,
        eventCount: Number(group.eventCount),
        marketCount: markets.length,
        totalVolume: totalVolume.toFixed(2),
        volume24h: totalVolume24h.toFixed(2),
        volume1w: totalVolume1w.toFixed(2),
        volume1m: totalVolume1m.toFixed(2),
        totalLiquidity: totalLiquidity.toFixed(2),
        endDate: group.endDate ?? null,
        platforms,
        markets: marketsWithOutcome,
      };
    });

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
   * Compute the top outcome (Yes/No prices) from the first market with data.
   * Returns the Yes price and computed No price for the ratio bar display.
   */
  private computeTopOutcome(
    markets: Array<{
      platform: string;
      outcomes: unknown;
      outcomePrices: unknown;
      yesBid: string | null;
      yesAsk: string | null;
      noBid: string | null;
      noAsk: string | null;
    }>
  ): { yesPrice: number; noPrice: number } | null {
    for (const market of markets) {
      if (market.platform === 'polymarket') {
        const outcomes = market.outcomes as string[] | null;
        const prices = market.outcomePrices as number[] | null;
        if (outcomes && prices && outcomes.length >= 2 && prices.length >= 2) {
          const yesIdx = outcomes.findIndex(
            (o) => o.toLowerCase() === 'yes'
          );
          const noIdx = outcomes.findIndex(
            (o) => o.toLowerCase() === 'no'
          );
          if (yesIdx !== -1 && noIdx !== -1) {
            return {
              yesPrice: prices[yesIdx],
              noPrice: prices[noIdx],
            };
          }
          // If no explicit Yes/No, use first two outcomes
          return {
            yesPrice: prices[0],
            noPrice: prices[1],
          };
        }
      } else if (market.platform === 'kalshi') {
        const yesBid = market.yesBid ? parseFloat(market.yesBid) : null;
        const yesAsk = market.yesAsk ? parseFloat(market.yesAsk) : null;
        const noBid = market.noBid ? parseFloat(market.noBid) : null;
        const noAsk = market.noAsk ? parseFloat(market.noAsk) : null;

        const yesPrice =
          yesBid !== null && yesAsk !== null
            ? (yesBid + yesAsk) / 2
            : yesBid ?? yesAsk;
        const noPrice =
          noBid !== null && noAsk !== null
            ? (noBid + noAsk) / 2
            : noBid ?? noAsk;

        if (yesPrice !== null && noPrice !== null) {
          return { yesPrice, noPrice };
        }
      }
    }
    return null;
  }

  /**
   * Get sort column
   */
  private getSortColumn(sort: string, totalVolumeAgg?: SQL, volume24hAgg?: SQL, volume1wAgg?: SQL, volume1mAgg?: SQL, totalLiquidityAgg?: SQL, maxEndDateAgg?: SQL) {
    switch (sort) {
      case 'volume':
        return totalVolumeAgg ?? schema.eventGroups.createdAt;
      case 'volume24h':
        return volume24hAgg ?? schema.eventGroups.createdAt;
      case 'volume1w':
        return volume1wAgg ?? schema.eventGroups.createdAt;
      case 'volume1m':
        return volume1mAgg ?? schema.eventGroups.createdAt;
      case 'openInterest':
        return totalLiquidityAgg ?? schema.eventGroups.createdAt;
      case 'endDate':
        return maxEndDateAgg ?? schema.eventGroups.createdAt;
      case 'name':
        return schema.eventGroups.name;
      case 'createdAt':
      default:
        return schema.eventGroups.createdAt;
    }
  }

  /**
   * Get distinct categories
   */
  async getCategories(): Promise<string[]> {
    const rows = await this.db
      .selectDistinct({ category: schema.eventGroups.category })
      .from(schema.eventGroups)
      .innerJoin(schema.events, eq(schema.events.eventGroupId, schema.eventGroups.id))
      .innerJoin(schema.markets, eq(schema.markets.eventId, schema.events.id))
      .where(
        and(
          isNotNull(schema.eventGroups.category),
          eq(schema.markets.status, 'active'),
          or(isNull(schema.events.endDate), gt(schema.events.endDate, sql`now()`))
        )
      )
      .orderBy(schema.eventGroups.category);
    return rows.map((r) => r.category!).filter(Boolean);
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

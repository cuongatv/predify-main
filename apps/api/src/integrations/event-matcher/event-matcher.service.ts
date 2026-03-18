import { Injectable, Inject, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DATABASE_CONNECTION } from '../../database';
import { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { eq, ne, isNull, and, or, sql, inArray, gte } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import * as schema from '../../database/schema';
import type { NewEventSimilarityCache } from '../../database/schema';
import {
  calculateCombinedSimilarity,
  calculateOutcomesSimilarity,
  calculateDateProximity,
} from '../../utils/string-similarity.util';
import {
  DEFAULT_MATCHING_CONFIG,
  getCanonicalCategory,
} from './event-matcher.config';
import type {
  EventForMatching,
  SimilarityResult,
  EventMatchCandidate,
  MatchResult,
  BatchMatchResult,
  MatchingConfig,
} from './types';

@Injectable()
export class EventMatcherService {
  private readonly logger = new Logger(EventMatcherService.name);
  private readonly config: MatchingConfig;

  constructor(
    @Inject(DATABASE_CONNECTION)
    private readonly db: PostgresJsDatabase<typeof schema>,
    private readonly configService: ConfigService
  ) {
    // Load config from environment or use defaults
    // Default threshold updated to 0.9 for stricter matching
    const threshold = this.configService.get<string>('SIMILARITY_THRESHOLD');
    this.config = {
      ...DEFAULT_MATCHING_CONFIG,
      similarityThreshold: threshold
        ? parseFloat(threshold)
        : 0.9, // Updated default to 0.9
    };
  }

  /**
   * Find potential matches for an event on other platforms
   */
  async findSimilarEvents(eventId: string): Promise<EventMatchCandidate[]> {
    // Get the source event with its outcomes
    const sourceEvent = await this.getEventForMatching(eventId);
    if (!sourceEvent) {
      this.logger.warn(`Event ${eventId} not found`);
      return [];
    }

    // Get all events from other platforms that aren't already in a group
    const candidateEvents = await this.db
      .select({
        id: schema.events.id,
        platform: schema.events.platform,
        name: schema.events.name,
        description: schema.events.description,
        category: schema.events.category,
        endDate: schema.events.endDate,
        eventGroupId: schema.events.eventGroupId,
      })
      .from(schema.events)
      .where(
        and(
          ne(schema.events.platform, sourceEvent.platform),
          isNull(schema.events.eventGroupId)
        )
      );

    // Batch-load outcomes for all candidates in 1 query (fixes N+1)
    const candidateIds = candidateEvents.map((c) => c.id);
    const outcomesByEventId = await this.batchLoadOutcomes(candidateIds);

    const candidates: EventMatchCandidate[] = [];

    for (const candidate of candidateEvents) {
      const eventForMatching: EventForMatching = {
        id: candidate.id,
        platform: candidate.platform,
        name: candidate.name,
        description: candidate.description,
        category: candidate.category,
        endDate: candidate.endDate,
        eventGroupId: candidate.eventGroupId,
        outcomes: outcomesByEventId.get(candidate.id) ?? [],
      };

      const similarity = this.calculateSimilarity(sourceEvent, eventForMatching);

      // Only include if above a minimum threshold
      if (similarity.overall >= 0.5) {
        candidates.push({
          event: eventForMatching,
          similarity,
        });
      }
    }

    // Sort by similarity descending
    candidates.sort((a, b) => b.similarity.overall - a.similarity.overall);

    return candidates;
  }

  /**
   * Calculate weighted similarity between two events
   */
  calculateSimilarity(
    eventA: EventForMatching,
    eventB: EventForMatching
  ): SimilarityResult {
    const { weights } = this.config;

    // Name similarity using combined Levenshtein + Jaccard
    const nameSimilarity = calculateCombinedSimilarity(eventA.name, eventB.name);

    // Category similarity with alias matching
    const categoryA = getCanonicalCategory(eventA.category);
    const categoryB = getCanonicalCategory(eventB.category);
    const categorySimilarity =
      categoryA && categoryB && categoryA === categoryB ? 1.0 : 0.0;

    // Date proximity
    const dateProximity = calculateDateProximity(eventA.endDate, eventB.endDate);

    // Outcomes similarity
    const outcomesSimilarity = calculateOutcomesSimilarity(
      eventA.outcomes,
      eventB.outcomes
    );

    // Calculate weighted overall score
    const overall =
      weights.name * nameSimilarity +
      weights.category * categorySimilarity +
      weights.dateProximity * dateProximity +
      weights.outcomes * outcomesSimilarity;

    return {
      overall,
      breakdown: {
        name: nameSimilarity,
        category: categorySimilarity,
        dateProximity,
        outcomes: outcomesSimilarity,
      },
    };
  }

  /**
   * Create a new event group and link events to it
   */
  async createEventGroup(
    eventIds: string[],
    confidence: number,
    isManual = false
  ): Promise<string> {
    if (eventIds.length === 0) {
      throw new Error('At least one event ID is required');
    }

    // Get the first event to use as the base for the group name
    const firstEvent = await this.db.query.events.findFirst({
      where: eq(schema.events.id, eventIds[0]),
    });

    if (!firstEvent) {
      throw new Error(`Event ${eventIds[0]} not found`);
    }

    // Create the event group
    const [group] = await this.db
      .insert(schema.eventGroups)
      .values({
        name: firstEvent.name,
        description: firstEvent.description,
        category: firstEvent.category,
        matchConfidence: confidence.toFixed(4),
        isManualMatch: isManual,
      })
      .returning({ id: schema.eventGroups.id });

    // Link all events to the group
    for (const eventId of eventIds) {
      await this.addEventToGroup(eventId, group.id);
    }

    this.logger.log(
      `Created EventGroup ${group.id} with ${eventIds.length} events (confidence: ${confidence.toFixed(4)})`
    );

    return group.id;
  }

  /**
   * Add an event to an existing event group
   */
  async addEventToGroup(eventId: string, groupId: string): Promise<void> {
    await this.db
      .update(schema.events)
      .set({
        eventGroupId: groupId,
        updatedAt: new Date(),
      })
      .where(eq(schema.events.id, eventId));

    this.logger.debug(`Linked event ${eventId} to group ${groupId}`);
  }

  /**
   * Remove an event from its event group
   */
  async removeEventFromGroup(eventId: string): Promise<void> {
    await this.db
      .update(schema.events)
      .set({
        eventGroupId: null,
        updatedAt: new Date(),
      })
      .where(eq(schema.events.id, eventId));

    this.logger.debug(`Unlinked event ${eventId} from its group`);
  }

  /**
   * Process a single new event and try to match it
   */
  async processNewEvent(eventId: string): Promise<MatchResult> {
    const event = await this.getEventForMatching(eventId);
    if (!event) {
      return {
        matched: false,
        eventGroupId: null,
        confidence: 0,
        action: 'no_match',
      };
    }

    // Skip if already in a group
    if (event.eventGroupId) {
      return {
        matched: true,
        eventGroupId: event.eventGroupId,
        confidence: 1.0,
        action: 'no_match',
      };
    }

    // Find similar events
    const candidates = await this.findSimilarEvents(eventId);

    // Check for events already in groups (to join existing group)
    const eventsInGroups = await this.db
      .select({
        id: schema.events.id,
        platform: schema.events.platform,
        name: schema.events.name,
        description: schema.events.description,
        category: schema.events.category,
        endDate: schema.events.endDate,
        eventGroupId: schema.events.eventGroupId,
      })
      .from(schema.events)
      .where(
        and(
          ne(schema.events.platform, event.platform),
          sql`${schema.events.eventGroupId} IS NOT NULL`
        )
      );

    // Batch-load outcomes for eventsInGroups in 1 query (fixes N+1)
    const groupedEventIds = eventsInGroups.map((e) => e.id);
    const groupedOutcomes = await this.batchLoadOutcomes(groupedEventIds);

    // Check similarity against events in existing groups
    for (const groupedEvent of eventsInGroups) {
      const eventForMatching: EventForMatching = {
        ...groupedEvent,
        outcomes: groupedOutcomes.get(groupedEvent.id) ?? [],
      };

      const similarity = this.calculateSimilarity(event, eventForMatching);

      if (similarity.overall >= this.config.similarityThreshold) {
        // Add to existing group
        await this.addEventToGroup(eventId, groupedEvent.eventGroupId!);
        return {
          matched: true,
          eventGroupId: groupedEvent.eventGroupId,
          confidence: similarity.overall,
          action: 'added_to_group',
        };
      }
    }

    // Check if any ungrouped candidate meets threshold
    for (const candidate of candidates) {
      if (candidate.similarity.overall >= this.config.similarityThreshold) {
        // Create new group with both events
        const groupId = await this.createEventGroup(
          [eventId, candidate.event.id],
          candidate.similarity.overall,
          false
        );
        return {
          matched: true,
          eventGroupId: groupId,
          confidence: candidate.similarity.overall,
          action: 'created_group',
        };
      }
    }

    // No match found - create standalone group for this event
    const standaloneGroupId = await this.createEventGroup(
      [eventId],
      1.0, // 100% confidence for self
      false
    );
    return {
      matched: true,
      eventGroupId: standaloneGroupId,
      confidence: 1.0,
      action: 'created_standalone',
    };
  }

  /**
   * Run batch matching on all unlinked events
   */
  async runBatchMatching(): Promise<BatchMatchResult> {
    const result: BatchMatchResult = {
      processed: 0,
      matched: 0,
      groupsCreated: 0,
      eventsLinked: 0,
    };

    // Get all events without an event group
    const unlinkedEvents = await this.db
      .select({ id: schema.events.id })
      .from(schema.events)
      .where(isNull(schema.events.eventGroupId));

    this.logger.log(
      `Starting batch matching for ${unlinkedEvents.length} events`
    );

    for (const event of unlinkedEvents) {
      result.processed++;

      const matchResult = await this.processNewEvent(event.id);

      if (matchResult.matched) {
        result.matched++;

        if (matchResult.action === 'created_group') {
          result.groupsCreated++;
          result.eventsLinked += 2; // Both events linked
        } else if (matchResult.action === 'added_to_group') {
          result.eventsLinked++;
        } else if (matchResult.action === 'created_standalone') {
          result.groupsCreated++;
          result.eventsLinked++; // Single event linked to standalone group
        }
      }
    }

    this.logger.log(
      `Batch matching complete: ${result.processed} processed, ${result.matched} matched, ${result.groupsCreated} groups created`
    );

    return result;
  }

  /**
   * Compute similarity scores for recently-updated events and write to event_similarity_cache.
   * Only processes events updated within windowMinutes; ON CONFLICT DO NOTHING skips already-cached pairs.
   * Uses bulk inserts per recent event to avoid 25k+ sequential DB calls.
   *
   * Incremental flow:
   *   recent events (updated_at > now()-window)
   *     └── for each: compare vs all active events on other platform
   *           └── bulk INSERT event_similarity_cache ON CONFLICT DO NOTHING
   *                 (canonical order: smaller UUID = event_a_id)
   */
  async runIncrementalMatching(
    windowMinutes = 15
  ): Promise<{ pairs: number; matches: number }> {
    const cutoff = new Date(Date.now() - windowMinutes * 60 * 1000);

    // 1. Find recently updated active events
    const recentEvents = await this.db
      .select({
        id: schema.events.id,
        platform: schema.events.platform,
        name: schema.events.name,
        description: schema.events.description,
        category: schema.events.category,
        endDate: schema.events.endDate,
        eventGroupId: schema.events.eventGroupId,
      })
      .from(schema.events)
      .where(
        and(
          eq(schema.events.status, 'active'),
          gte(schema.events.updatedAt, cutoff),
        )
      );

    if (recentEvents.length === 0) {
      this.logger.log('runIncrementalMatching: no recently updated events');
      return { pairs: 0, matches: 0 };
    }

    this.logger.log(
      `runIncrementalMatching: ${recentEvents.length} recent events, window=${windowMinutes}min`
    );

    // 2. Load ALL active events from both platforms for comparison
    const allActiveEvents = await this.db
      .select({
        id: schema.events.id,
        platform: schema.events.platform,
        name: schema.events.name,
        description: schema.events.description,
        category: schema.events.category,
        endDate: schema.events.endDate,
        eventGroupId: schema.events.eventGroupId,
      })
      .from(schema.events)
      .where(eq(schema.events.status, 'active'));

    // 3. Batch-load outcomes for all event IDs in 1 query
    const allIds = [...new Set([
      ...recentEvents.map((e) => e.id),
      ...allActiveEvents.map((e) => e.id),
    ])];
    const outcomesByEventId = await this.batchLoadOutcomes(allIds);

    // Group active events by platform for O(1) lookup
    const byPlatform: Record<string, typeof allActiveEvents> = {
      polymarket: allActiveEvents.filter((e) => e.platform === 'polymarket'),
      kalshi: allActiveEvents.filter((e) => e.platform === 'kalshi'),
    };

    let pairsProcessed = 0;
    let matchesFound = 0;

    // 4. For each recent event, bulk-insert its similarity scores vs the other platform
    for (const recentEvent of recentEvents) {
      const otherPlatform = recentEvent.platform === 'polymarket' ? 'kalshi' : 'polymarket';
      const candidates = byPlatform[otherPlatform];

      if (!candidates || candidates.length === 0) continue;

      const recentForMatching: EventForMatching = {
        id: recentEvent.id,
        platform: recentEvent.platform,
        name: recentEvent.name,
        description: recentEvent.description,
        category: recentEvent.category,
        endDate: recentEvent.endDate,
        eventGroupId: recentEvent.eventGroupId,
        outcomes: outcomesByEventId.get(recentEvent.id) ?? [],
      };

      const rows: NewEventSimilarityCache[] = [];

      // Yield to the event loop every YIELD_EVERY candidates.
      // calculateSimilarity() is pure synchronous CPU (Levenshtein + Jaccard).
      // Without yields, 1,000 candidates × N recent events = seconds of blocked
      // event loop → all HTTP requests queue up and time out.
      const YIELD_EVERY = 50;

      for (let ci = 0; ci < candidates.length; ci++) {
        // Yield every YIELD_EVERY iterations so pending HTTP requests can be served
        if (ci > 0 && ci % YIELD_EVERY === 0) {
          await new Promise<void>((resolve) => setImmediate(resolve));
        }

        const candidate = candidates[ci];
        const candidateForMatching: EventForMatching = {
          id: candidate.id,
          platform: candidate.platform,
          name: candidate.name,
          description: candidate.description,
          category: candidate.category,
          endDate: candidate.endDate,
          eventGroupId: candidate.eventGroupId,
          outcomes: outcomesByEventId.get(candidate.id) ?? [],
        };

        const similarity = this.calculateSimilarity(recentForMatching, candidateForMatching);

        // Canonical ordering: smaller UUID = event_a_id (prevents duplicate pairs)
        const [eventAId, eventBId] =
          recentEvent.id < candidate.id
            ? [recentEvent.id, candidate.id]
            : [candidate.id, recentEvent.id];

        const isMatch = similarity.overall >= this.config.similarityThreshold;

        rows.push({
          eventAId,
          eventBId,
          totalScore: similarity.overall.toFixed(4),
          nameScore: similarity.breakdown.name.toFixed(4),
          dateScore: similarity.breakdown.dateProximity.toFixed(4),
          outcomesScore: similarity.breakdown.outcomes.toFixed(4),
          categoryScore: similarity.breakdown.category.toFixed(4),
          isMatch,
        });

        pairsProcessed++;
        if (isMatch) matchesFound++;
      }

      // Bulk insert all rows for this recent event in chunks to stay under the
      // Postgres 65535-parameter limit (8999 rows × 8 cols = 71992 params > limit).
      // Chunk size 500: 500 × 8 = 4000 params — well within the limit.
      const CHUNK_SIZE = 500;
      for (let i = 0; i < rows.length; i += CHUNK_SIZE) {
        const chunk = rows.slice(i, i + CHUNK_SIZE);
        try {
          await this.db
            .insert(schema.eventSimilarityCache)
            .values(chunk)
            .onConflictDoNothing();
        } catch (error) {
          // FK violation: one of the events was deleted between SELECT and INSERT
          const msg = error instanceof Error ? error.message : String(error);
          this.logger.error(
            `Error inserting similarity cache for event ${recentEvent.id} (chunk ${i / CHUNK_SIZE + 1}, ${chunk.length} pairs) — skipping: ${msg}`,
          );
        }
      }
    }

    this.logger.log(
      `runIncrementalMatching complete: ${pairsProcessed} pairs scored, ${matchesFound} matches`
    );
    return { pairs: pairsProcessed, matches: matchesFound };
  }

  /**
   * Promote matched pairs from event_similarity_cache into event_groups.
   *
   * Routing (4 cases):
   *
   *   event_a_group | event_b_group | Action
   *   --------------|---------------|--------------------------------------
   *   null          | null          | createEventGroup([a, b], score)
   *   non-null      | null          | addEventToGroup(b, a.groupId)
   *   null          | non-null      | addEventToGroup(a, b.groupId)
   *   non-null      | non-null      | skip — both already linked (TODO-009)
   *
   * Processes LIMIT 500 per run to cap job duration. Filters out already-linked
   * pairs (both events in groups) so the 500-slot budget is never starved by
   * previously-promoted pairs.
   * Per-pair try/catch swallows FK violations (events deleted between SELECT and UPDATE).
   */
  async promoteMatchedPairs(): Promise<{ promoted: number; skipped: number }> {
    const eventA = alias(schema.events, 'event_a');
    const eventB = alias(schema.events, 'event_b');

    const pairs = await this.db
      .select({
        eventAId: schema.eventSimilarityCache.eventAId,
        eventBId: schema.eventSimilarityCache.eventBId,
        totalScore: schema.eventSimilarityCache.totalScore,
        aGroupId: eventA.eventGroupId,
        bGroupId: eventB.eventGroupId,
        aName: eventA.name,
      })
      .from(schema.eventSimilarityCache)
      .innerJoin(eventA, eq(schema.eventSimilarityCache.eventAId, eventA.id))
      .innerJoin(eventB, eq(schema.eventSimilarityCache.eventBId, eventB.id))
      .where(
        and(
          eq(schema.eventSimilarityCache.isMatch, true),
          // Skip pairs where both events are already in groups (Case 4 starvation fix)
          or(isNull(eventA.eventGroupId), isNull(eventB.eventGroupId)),
        ),
      )
      .limit(500);

    if (pairs.length === 0) {
      this.logger.log('promoteMatchedPairs: no matched pairs to promote');
      return { promoted: 0, skipped: 0 };
    }

    this.logger.log(`promoteMatchedPairs: ${pairs.length} matched pair(s) found`);

    let promoted = 0;
    let skipped = 0;
    // Within-batch dedup: track event IDs already promoted this run.
    // Prevents duplicate groups when the same event appears in multiple is_match=true pairs.
    const promotedInRun = new Set<string>();

    for (const pair of pairs) {
      const { eventAId, eventBId, totalScore, aGroupId, bGroupId } = pair;
      const score = totalScore ? parseFloat(totalScore) : 0;

      // Skip if either event was already acted on earlier in this batch
      if (promotedInRun.has(eventAId) || promotedInRun.has(eventBId)) {
        this.logger.debug(
          `promoteMatchedPairs: skipping (${eventAId}, ${eventBId}) — event already promoted this run`,
        );
        skipped++;
        continue;
      }

      try {
        if (!aGroupId && !bGroupId) {
          // Case 1: Both unlinked → create new event group
          await this.createEventGroup([eventAId, eventBId], score);
          promotedInRun.add(eventAId);
          promotedInRun.add(eventBId);
          promoted++;
        } else if (aGroupId && !bGroupId) {
          // Case 2: A has group, B does not → add B to A's group
          await this.addEventToGroup(eventBId, aGroupId);
          promotedInRun.add(eventBId);
          promoted++;
        } else if (!aGroupId && bGroupId) {
          // Case 3: B has group, A does not → add A to B's group
          await this.addEventToGroup(eventAId, bGroupId);
          promotedInRun.add(eventAId);
          promoted++;
        } else {
          // Case 4: Both have groups → skip (TODO-009: implement group merge)
          this.logger.debug(
            `promoteMatchedPairs: skipping (${eventAId}, ${eventBId}) — both already linked`,
          );
          skipped++;
        }
      } catch (error) {
        this.logger.error(
          `promoteMatchedPairs: error on pair (${eventAId}, ${eventBId}) — skipping:`,
          error,
        );
      }
    }

    this.logger.log(
      `promoteMatchedPairs complete: ${promoted} promoted, ${skipped} skipped`,
    );
    return { promoted, skipped };
  }

  /**
   * Get event data prepared for matching
   */
  private async getEventForMatching(
    eventId: string
  ): Promise<EventForMatching | null> {
    const event = await this.db.query.events.findFirst({
      where: eq(schema.events.id, eventId),
    });

    if (!event) return null;

    const outcomes = await this.getEventOutcomes(eventId);

    return {
      id: event.id,
      platform: event.platform,
      name: event.name,
      description: event.description,
      category: event.category,
      endDate: event.endDate,
      eventGroupId: event.eventGroupId,
      outcomes,
    };
  }

  /**
   * Batch-load outcomes for multiple events in a single DB query.
   * Replaces N calls to getEventOutcomes() with 1 query.
   * Returns a Map<eventId, string[]> — entries present for all requested IDs.
   */
  async batchLoadOutcomes(eventIds: string[]): Promise<Map<string, string[]>> {
    if (eventIds.length === 0) return new Map();

    const markets = await this.db
      .select({
        eventId: schema.markets.eventId,
        platform: schema.markets.platform,
        outcomes: schema.markets.outcomes,
        yesSubTitle: schema.markets.yesSubTitle,
        noSubTitle: schema.markets.noSubTitle,
      })
      .from(schema.markets)
      .where(inArray(schema.markets.eventId, eventIds));

    // Build outcome sets per event (Set maintains uniqueness, matching getEventOutcomes logic)
    const setsPerEvent = new Map<string, Set<string>>();
    for (const id of eventIds) {
      setsPerEvent.set(id, new Set<string>());
    }

    for (const market of markets) {
      const outcomeSet = setsPerEvent.get(market.eventId);
      if (!outcomeSet) continue;

      if (market.platform === 'polymarket') {
        const marketOutcomes = market.outcomes as string[] | null;
        if (marketOutcomes && Array.isArray(marketOutcomes)) {
          marketOutcomes.forEach((o) => outcomeSet.add(o));
        }
      } else if (market.platform === 'kalshi') {
        outcomeSet.add(market.yesSubTitle || 'Yes');
        outcomeSet.add(market.noSubTitle || 'No');
      }
    }

    const result = new Map<string, string[]>();
    for (const [eventId, outcomeSet] of setsPerEvent) {
      result.set(eventId, Array.from(outcomeSet));
    }
    return result;
  }

  /**
   * Get all unique outcomes for an event from its markets.
   * For single-event lookups (e.g., getEventForMatching).
   * For bulk lookups, use batchLoadOutcomes() instead.
   * NOTE: Using market-level outcome data instead of contracts
   */
  private async getEventOutcomes(eventId: string): Promise<string[]> {
    const markets = await this.db
      .select({
        id: schema.markets.id,
        platform: schema.markets.platform,
        outcomes: schema.markets.outcomes,
        yesSubTitle: schema.markets.yesSubTitle,
        noSubTitle: schema.markets.noSubTitle,
      })
      .from(schema.markets)
      .where(eq(schema.markets.eventId, eventId));

    if (markets.length === 0) return [];

    // Collect unique outcomes from market-level data
    const outcomes = new Set<string>();

    for (const market of markets) {
      if (market.platform === 'polymarket') {
        // Polymarket: outcomes is a JSONB array of strings
        const marketOutcomes = market.outcomes as string[] | null;
        if (marketOutcomes && Array.isArray(marketOutcomes)) {
          marketOutcomes.forEach((o) => outcomes.add(o));
        }
      } else if (market.platform === 'kalshi') {
        // Kalshi: binary yes/no with optional sub-titles
        const yesLabel = market.yesSubTitle || 'Yes';
        const noLabel = market.noSubTitle || 'No';
        outcomes.add(yesLabel);
        outcomes.add(noLabel);
      }
    }

    return Array.from(outcomes);
  }
}

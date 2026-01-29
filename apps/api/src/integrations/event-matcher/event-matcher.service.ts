import { Injectable, Inject, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DATABASE_CONNECTION } from '../../database';
import { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { eq, ne, isNull, and, sql } from 'drizzle-orm';
import * as schema from '../../database/schema';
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

    // Get outcomes for each candidate event
    const candidates: EventMatchCandidate[] = [];

    for (const candidate of candidateEvents) {
      const outcomes = await this.getEventOutcomes(candidate.id);
      const eventForMatching: EventForMatching = {
        id: candidate.id,
        platform: candidate.platform,
        name: candidate.name,
        description: candidate.description,
        category: candidate.category,
        endDate: candidate.endDate,
        eventGroupId: candidate.eventGroupId,
        outcomes,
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

    // Check similarity against events in existing groups
    for (const groupedEvent of eventsInGroups) {
      const outcomes = await this.getEventOutcomes(groupedEvent.id);
      const eventForMatching: EventForMatching = {
        ...groupedEvent,
        outcomes,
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
   * Get all unique outcomes for an event from its markets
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

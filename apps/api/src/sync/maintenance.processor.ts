import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Inject, Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { and, ne, isNotNull, lt } from 'drizzle-orm';
import * as schema from '../database/schema';
import { DATABASE_CONNECTION } from '../database';
import { EventMatcherService } from '../integrations/event-matcher/event-matcher.service';
import { WORKER_LOCK_DURATION_MS } from './sync.constants';

/*
 * MaintenanceProcessor
 * Queue: event-maintenance
 *
 * Handles three job types dispatched from SyncSchedulerService:
 *
 *   stale-check      (@Cron every 15 min)
 *     └── UPDATE events SET status='closed'
 *           WHERE status != 'closed' AND end_date IS NOT NULL AND end_date < now()
 *
 *   event-match      (@Cron every 10 min)
 *     └── EventMatcherService.runIncrementalMatching(15)
 *           ├── find events with updated_at > now()-15min     [1 query]
 *           ├── load all active events from other platform    [1 query]
 *           ├── batchLoadOutcomes(all IDs)                    [1 query]
 *           └── for each recent event:
 *                 ├── Levenshtein+Jaccard vs each candidate   [CPU — yields every 50]
 *                 └── bulk INSERT event_similarity_cache      [chunked, 500 rows each]
 *                       ON CONFLICT DO NOTHING
 *
 *   group-promotion  (@Cron every 30 min)
 *     └── EventMatcherService.promoteMatchedPairs()
 *           ├── SELECT cache JOIN event_a JOIN event_b        [1 join query]
 *           │     WHERE is_match=true LIMIT 500
 *           └── for each pair (4-case routing):
 *                 Case 1: both unlinked → createEventGroup([a,b])
 *                 Case 2: A linked, B not → addEventToGroup(b, a.groupId)
 *                 Case 3: B linked, A not → addEventToGroup(a, b.groupId)
 *                 Case 4: both linked → skip (TODO-009: group merge)
 *
 * Retry: 3× exponential backoff (via SYNC_JOB_OPTIONS on enqueue)
 * Concurrency: 1 (sequential — DB-heavy operations)
 * Lock: 5 min (WORKER_LOCK_DURATION_MS) — jobs can take minutes at scale
 */
@Processor('event-maintenance', { concurrency: 1, lockDuration: WORKER_LOCK_DURATION_MS })
export class MaintenanceProcessor extends WorkerHost {
  private readonly logger = new Logger(MaintenanceProcessor.name);

  constructor(
    @Inject(DATABASE_CONNECTION)
    private readonly db: PostgresJsDatabase<typeof schema>,
    private readonly eventMatcherService: EventMatcherService,
  ) {
    super();
  }

  async process(job: Job): Promise<unknown> {
    switch (job.name) {
      case 'stale-check':
        return this.runStaleCheck(job);
      case 'event-match':
        return this.runEventMatch(job);
      case 'group-promotion':
        return this.runGroupPromotion(job);
      default:
        throw new Error(`Unknown maintenance job type: ${job.name}`);
    }
  }

  // ==========================================================================
  // Job Handlers
  // ==========================================================================

  /**
   * Mark events as closed when their endDate has passed.
   * Single UPDATE query — runs every 15 minutes.
   */
  private async runStaleCheck(job: Job): Promise<{ closed: number }> {
    this.logger.log(`Processing job ${job.id}: stale-check`);

    const now = new Date();
    const result = await this.db
      .update(schema.events)
      .set({ status: 'closed', updatedAt: now })
      .where(
        and(
          ne(schema.events.status, 'closed'),
          isNotNull(schema.events.endDate),
          lt(schema.events.endDate, now),
        ),
      )
      .returning({ id: schema.events.id });

    const closedCount = result.length;
    this.logger.log(`stale-check complete: closed ${closedCount} events`);
    return { closed: closedCount };
  }

  /**
   * Compute similarity scores for recently-updated events and persist to cache.
   * Runs every 10 minutes via cron; incremental — only processes events
   * updated in the last 15 minutes to stay within job budget.
   */
  private async runEventMatch(job: Job): Promise<{ pairs: number; matches: number }> {
    this.logger.log(`Processing job ${job.id}: event-match`);

    const result = await this.eventMatcherService.runIncrementalMatching(15);

    this.logger.log(
      `event-match complete: ${result.pairs} pairs scored, ${result.matches} matches found`,
    );
    return result;
  }

  /**
   * Promote matched pairs from event_similarity_cache into event_groups.
   * Runs every 30 minutes via cron; processes up to 500 pairs per run.
   */
  private async runGroupPromotion(
    job: Job,
  ): Promise<{ promoted: number; skipped: number }> {
    this.logger.log(`Processing job ${job.id}: group-promotion`);

    const result = await this.eventMatcherService.promoteMatchedPairs();

    this.logger.log(
      `group-promotion complete: ${result.promoted} promoted, ${result.skipped} skipped`,
    );
    return result;
  }
}

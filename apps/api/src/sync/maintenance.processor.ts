import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Inject, Logger } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Job, Queue } from 'bullmq';
import { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { and, ne, isNotNull, lt } from 'drizzle-orm';
import * as schema from '../database/schema';
import { DATABASE_CONNECTION } from '../database';
import { EventMatcherService } from '../integrations/event-matcher/event-matcher.service';
import { SYNC_JOB_OPTIONS, WORKER_LOCK_DURATION_MS } from './sync.constants';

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
 *   event-match      (@Cron every 10 min) — DISPATCH ONLY, runs fast
 *     └── getRecentEventIds(15)             [1 query]
 *           └── for each ID: scoringQueue.add('score-event', {eventId})
 *                 jobId = "score-event-{eventId}" (BullMQ dedup)
 *         → CPU scoring runs in event-scoring queue (EventScoringProcessor)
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
 * Concurrency: 1 (sequential — stale-check and group-promotion are DB-heavy)
 * Lock: 5 min (WORKER_LOCK_DURATION_MS)
 */
@Processor('event-maintenance', { concurrency: 1, lockDuration: WORKER_LOCK_DURATION_MS })
export class MaintenanceProcessor extends WorkerHost {
  private readonly logger = new Logger(MaintenanceProcessor.name);

  constructor(
    @Inject(DATABASE_CONNECTION)
    private readonly db: PostgresJsDatabase<typeof schema>,
    private readonly eventMatcherService: EventMatcherService,
    @InjectQueue('event-scoring') private readonly scoringQueue: Queue,
  ) {
    super();
  }

  async process(job: Job): Promise<unknown> {
    switch (job.name) {
      case 'stale-check':
        return this.runStaleCheck(job);
      case 'event-match':
        return this.runEventMatchDispatch(job);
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
   * Dispatch one score-event job per recently-updated event into event-scoring queue.
   * Fast — only queries event IDs, then enqueues. CPU scoring runs in EventScoringProcessor.
   * BullMQ dedup (jobId) prevents duplicate scoring if cron overlaps a slow run.
   */
  private async runEventMatchDispatch(job: Job): Promise<{ dispatched: number }> {
    this.logger.log(`Processing job ${job.id}: event-match (dispatch)`);

    const eventIds = await this.eventMatcherService.getRecentEventIds(15);

    if (eventIds.length === 0) {
      this.logger.log('event-match: no recently updated events');
      return { dispatched: 0 };
    }

    for (const eventId of eventIds) {
      await this.scoringQueue.add(
        'score-event',
        { eventId },
        {
          ...SYNC_JOB_OPTIONS,
          jobId: `score-event-${eventId}`, // dedup: skip if already queued/active
        },
      );
    }

    this.logger.log(`event-match: dispatched ${eventIds.length} score-event jobs`);
    return { dispatched: eventIds.length };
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

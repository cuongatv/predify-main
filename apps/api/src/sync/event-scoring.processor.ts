import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { EventMatcherService } from '../integrations/event-matcher/event-matcher.service';
import { SCORING_CONCURRENCY, WORKER_LOCK_DURATION_MS } from './sync.constants';

/*
 * EventScoringProcessor
 * Queue: event-scoring
 *
 * Scores one event against all active events on the other platform.
 * Jobs are dispatched by MaintenanceProcessor when the event-match cron fires.
 *
 * Per-job flow:
 *   score-event ({ eventId })
 *     ├── getEventForMatching(eventId)           [1 query]
 *     ├── SELECT candidates from other platform  [1 query]
 *     ├── batchLoadOutcomes(source + candidates) [1 query]
 *     ├── calculateSimilarity() × N              [CPU — ~1,000 ops, completes in seconds]
 *     └── bulk INSERT event_similarity_cache     [chunked 500 rows, ON CONFLICT DO NOTHING]
 *
 * Job dedup: MaintenanceProcessor uses jobId = "score-event-{eventId}".
 * BullMQ skips enqueueing if a job with that ID is already waiting or active,
 * preventing duplicate work when the 10-min cron fires before a slow run finishes.
 *
 * Concurrency: SCORING_CONCURRENCY (2) — parallel jobs keep DB busy without
 * saturating the event loop. Each job is CPU-short (~1-3s), so 2 concurrent
 * is safe and doubles throughput vs concurrency:1.
 *
 * Lock: WORKER_LOCK_DURATION_MS — well above the expected job runtime.
 */
@Processor('event-scoring', { concurrency: SCORING_CONCURRENCY, lockDuration: WORKER_LOCK_DURATION_MS })
export class EventScoringProcessor extends WorkerHost {
  private readonly logger = new Logger(EventScoringProcessor.name);

  constructor(private readonly eventMatcherService: EventMatcherService) {
    super();
  }

  async process(job: Job<{ eventId: string }>): Promise<{ pairs: number; matches: number }> {
    const { eventId } = job.data;
    this.logger.debug(`Processing job ${job.id}: score-event for ${eventId}`);
    return this.eventMatcherService.scoreOneEvent(eventId);
  }
}

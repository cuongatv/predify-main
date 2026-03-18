/**
 * Shared BullMQ job options for sync jobs.
 * Applied by both SyncSchedulerService (cron) and SyncController (manual trigger).
 */

/** Max number of events to upsert concurrently per page within a sync job. */
export const UPSERT_CONCURRENCY = 10;

/**
 * BullMQ worker lock duration in ms. Default is 30s — too short for jobs that
 * page through thousands of markets or compute thousands of similarity pairs.
 * Set to 5 minutes; BullMQ renews every lockDuration/2 (2.5 min heartbeat).
 */
export const WORKER_LOCK_DURATION_MS = 5 * 60 * 1000; // 5 minutes

export const SYNC_JOB_OPTIONS = {
  removeOnComplete: 100,
  removeOnFail: 50,
  attempts: 3,
  backoff: { type: 'exponential' as const, delay: 5000 },
} as const;

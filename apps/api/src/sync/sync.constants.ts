/**
 * Shared BullMQ job options for sync jobs.
 * Applied by both SyncSchedulerService (cron) and SyncController (manual trigger).
 */
export const SYNC_JOB_OPTIONS = {
  removeOnComplete: 100,
  removeOnFail: 50,
  attempts: 3,
  backoff: { type: 'exponential' as const, delay: 5000 },
} as const;

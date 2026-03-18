import { Test, TestingModule } from '@nestjs/testing';
import { getQueueToken } from '@nestjs/bullmq';
import { MaintenanceProcessor } from './maintenance.processor';
import { DATABASE_CONNECTION } from '../database';
import { EventMatcherService } from '../integrations/event-matcher/event-matcher.service';
import { Job } from 'bullmq';

const makeJob = (name: string): Job => ({ id: `test-${name}`, name } as Job);

/**
 * Creates a Drizzle update chain:
 *   db.update(table).set(v).where(w).returning(fields)
 */
function makeUpdateChain(returningResult: unknown[]) {
  const returning = jest.fn().mockResolvedValue(returningResult);
  const where = jest.fn().mockReturnValue({ returning });
  const set = jest.fn().mockReturnValue({ where });
  const update = jest.fn().mockReturnValue({ set });
  return { update, set, where, returning };
}

/** Builds a TestingModule with stub db, eventMatcherService, and scoringQueue. */
async function buildModule(opts: {
  updateChain?: ReturnType<typeof makeUpdateChain>;
  serviceStubs?: Partial<Record<string, jest.Mock>>;
  scoringQueueAdd?: jest.Mock;
}) {
  const { updateChain, serviceStubs = {}, scoringQueueAdd = jest.fn().mockResolvedValue(undefined) } = opts;
  const db = updateChain ? { update: updateChain.update } : { update: jest.fn() };

  const module: TestingModule = await Test.createTestingModule({
    providers: [
      MaintenanceProcessor,
      { provide: DATABASE_CONNECTION, useValue: db },
      {
        provide: EventMatcherService,
        useValue: {
          getRecentEventIds: jest.fn(),
          promoteMatchedPairs: jest.fn(),
          ...serviceStubs,
        },
      },
      {
        provide: getQueueToken('event-scoring'),
        useValue: { add: scoringQueueAdd },
      },
    ],
  }).compile();

  const processor = module.get(MaintenanceProcessor);
  const svc = module.get(EventMatcherService) as jest.Mocked<EventMatcherService>;
  return { processor, svc, scoringQueueAdd };
}

describe('MaintenanceProcessor', () => {
  // ============================================================================
  // stale-check
  // ============================================================================

  describe('stale-check job', () => {
    it('marks overdue events closed and returns the count', async () => {
      const chain = makeUpdateChain([{ id: 'evt-1' }, { id: 'evt-2' }]);
      const { processor } = await buildModule({ updateChain: chain });

      const result = await processor.process(makeJob('stale-check'));

      expect(chain.update).toHaveBeenCalledTimes(1);
      expect(chain.set).toHaveBeenCalledWith(expect.objectContaining({ status: 'closed' }));
      expect(result).toEqual({ closed: 2 });
    });

    it('returns closed=0 when no events are overdue', async () => {
      const chain = makeUpdateChain([]);
      const { processor } = await buildModule({ updateChain: chain });

      const result = await processor.process(makeJob('stale-check'));

      expect(result).toEqual({ closed: 0 });
    });

    it('re-throws DB errors so BullMQ can retry', async () => {
      const returning = jest.fn().mockRejectedValue(new Error('DB connection lost'));
      const where = jest.fn().mockReturnValue({ returning });
      const set = jest.fn().mockReturnValue({ where });
      const update = jest.fn().mockReturnValue({ set });
      const { processor } = await buildModule({ updateChain: { update, set, where, returning } });

      await expect(processor.process(makeJob('stale-check'))).rejects.toThrow('DB connection lost');
    });
  });

  // ============================================================================
  // event-match (dispatch)
  // ============================================================================

  describe('event-match job', () => {
    it('dispatches one score-event job per recent event ID', async () => {
      const scoringQueueAdd = jest.fn().mockResolvedValue(undefined);
      const { processor, svc } = await buildModule({
        serviceStubs: {
          getRecentEventIds: jest.fn().mockResolvedValue(['evt-1', 'evt-2', 'evt-3']),
        },
        scoringQueueAdd,
      });

      const result = await processor.process(makeJob('event-match'));

      expect(svc.getRecentEventIds).toHaveBeenCalledWith(15);
      expect(scoringQueueAdd).toHaveBeenCalledTimes(3);
      expect(scoringQueueAdd).toHaveBeenCalledWith(
        'score-event',
        { eventId: 'evt-1' },
        expect.objectContaining({ jobId: 'score-event-evt-1' }),
      );
      expect(result).toEqual({ dispatched: 3 });
    });

    it('returns dispatched=0 and skips queue when no recent events', async () => {
      const scoringQueueAdd = jest.fn();
      const { processor } = await buildModule({
        serviceStubs: { getRecentEventIds: jest.fn().mockResolvedValue([]) },
        scoringQueueAdd,
      });

      const result = await processor.process(makeJob('event-match'));

      expect(scoringQueueAdd).not.toHaveBeenCalled();
      expect(result).toEqual({ dispatched: 0 });
    });

    it('uses jobId = score-event-{eventId} for BullMQ dedup', async () => {
      const scoringQueueAdd = jest.fn().mockResolvedValue(undefined);
      const { processor } = await buildModule({
        serviceStubs: { getRecentEventIds: jest.fn().mockResolvedValue(['evt-abc']) },
        scoringQueueAdd,
      });

      await processor.process(makeJob('event-match'));

      expect(scoringQueueAdd).toHaveBeenCalledWith(
        'score-event',
        { eventId: 'evt-abc' },
        expect.objectContaining({ jobId: 'score-event-evt-abc' }),
      );
    });
  });

  // ============================================================================
  // group-promotion
  // ============================================================================

  describe('group-promotion job', () => {
    it('delegates to promoteMatchedPairs and returns its result', async () => {
      const { processor, svc } = await buildModule({
        serviceStubs: {
          promoteMatchedPairs: jest.fn().mockResolvedValue({ promoted: 12, skipped: 3 }),
        },
      });

      const result = await processor.process(makeJob('group-promotion'));

      expect(svc.promoteMatchedPairs).toHaveBeenCalledTimes(1);
      expect(result).toEqual({ promoted: 12, skipped: 3 });
    });
  });

  // ============================================================================
  // unknown job name
  // ============================================================================

  describe('unknown job type', () => {
    it('throws an error with the unrecognized job name', async () => {
      const { processor } = await buildModule({});

      await expect(processor.process(makeJob('unknown-job'))).rejects.toThrow(
        'Unknown maintenance job type: unknown-job',
      );
    });
  });
});

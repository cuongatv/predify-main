import { Test, TestingModule } from '@nestjs/testing';
import { MaintenanceProcessor } from './maintenance.processor';
import { DATABASE_CONNECTION } from '../database';
import { EventMatcherService } from '../integrations/event-matcher/event-matcher.service';
import { Job } from 'bullmq';

const makeJob = (name: string): Job => ({ id: `test-${name}`, name } as Job);

/**
 * Creates a Drizzle update chain:
 *   db.update(table).set(v).where(w).returning(fields)
 * `returningResult` is the array of rows the query resolves with.
 */
function makeUpdateChain(returningResult: unknown[]) {
  const returning = jest.fn().mockResolvedValue(returningResult);
  const where = jest.fn().mockReturnValue({ returning });
  const set = jest.fn().mockReturnValue({ where });
  const update = jest.fn().mockReturnValue({ set });
  return { update, set, where, returning };
}

describe('MaintenanceProcessor', () => {
  let processor: MaintenanceProcessor;
  let eventMatcherService: jest.Mocked<Pick<EventMatcherService, 'runIncrementalMatching' | 'promoteMatchedPairs'>>;

  // ============================================================================
  // stale-check
  // ============================================================================

  describe('stale-check job', () => {
    it('marks overdue events closed and returns the count', async () => {
      const chain = makeUpdateChain([{ id: 'evt-1' }, { id: 'evt-2' }]);
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          MaintenanceProcessor,
          { provide: DATABASE_CONNECTION, useValue: { update: chain.update } },
          {
            provide: EventMatcherService,
            useValue: { runIncrementalMatching: jest.fn() },
          },
        ],
      }).compile();

      processor = module.get(MaintenanceProcessor);
      const result = await processor.process(makeJob('stale-check'));

      expect(chain.update).toHaveBeenCalledTimes(1);
      expect(chain.set).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'closed' }),
      );
      expect(result).toEqual({ closed: 2 });
    });

    it('returns closed=0 when no events are overdue', async () => {
      const chain = makeUpdateChain([]);
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          MaintenanceProcessor,
          { provide: DATABASE_CONNECTION, useValue: { update: chain.update } },
          {
            provide: EventMatcherService,
            useValue: { runIncrementalMatching: jest.fn() },
          },
        ],
      }).compile();

      processor = module.get(MaintenanceProcessor);
      const result = await processor.process(makeJob('stale-check'));

      expect(result).toEqual({ closed: 0 });
    });

    it('re-throws DB errors so BullMQ can retry', async () => {
      const returning = jest.fn().mockRejectedValue(new Error('DB connection lost'));
      const where = jest.fn().mockReturnValue({ returning });
      const set = jest.fn().mockReturnValue({ where });
      const update = jest.fn().mockReturnValue({ set });

      const module: TestingModule = await Test.createTestingModule({
        providers: [
          MaintenanceProcessor,
          { provide: DATABASE_CONNECTION, useValue: { update } },
          {
            provide: EventMatcherService,
            useValue: { runIncrementalMatching: jest.fn() },
          },
        ],
      }).compile();

      processor = module.get(MaintenanceProcessor);
      await expect(processor.process(makeJob('stale-check'))).rejects.toThrow('DB connection lost');
    });
  });

  // ============================================================================
  // event-match
  // ============================================================================

  describe('event-match job', () => {
    beforeEach(async () => {
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          MaintenanceProcessor,
          {
            provide: DATABASE_CONNECTION,
            useValue: { update: jest.fn() }, // not called by event-match
          },
          {
            provide: EventMatcherService,
            useValue: { runIncrementalMatching: jest.fn(), promoteMatchedPairs: jest.fn() },
          },
        ],
      }).compile();

      processor = module.get(MaintenanceProcessor);
      eventMatcherService = module.get(EventMatcherService) as jest.Mocked<
        Pick<EventMatcherService, 'runIncrementalMatching' | 'promoteMatchedPairs'>
      >;
    });

    it('delegates to runIncrementalMatching with 15-minute window', async () => {
      (eventMatcherService.runIncrementalMatching as jest.Mock).mockResolvedValue({
        pairs: 120,
        matches: 5,
      });

      const result = await processor.process(makeJob('event-match'));

      expect(eventMatcherService.runIncrementalMatching).toHaveBeenCalledWith(15);
      expect(result).toEqual({ pairs: 120, matches: 5 });
    });

    it('re-throws EventMatcherService errors so BullMQ can retry', async () => {
      (eventMatcherService.runIncrementalMatching as jest.Mock).mockRejectedValue(
        new Error('Matcher failure'),
      );

      await expect(processor.process(makeJob('event-match'))).rejects.toThrow('Matcher failure');
    });
  });

  // ============================================================================
  // group-promotion
  // ============================================================================

  describe('group-promotion job', () => {
    it('delegates to promoteMatchedPairs and returns its result', async () => {
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          MaintenanceProcessor,
          {
            provide: DATABASE_CONNECTION,
            useValue: { update: jest.fn() },
          },
          {
            provide: EventMatcherService,
            useValue: {
              runIncrementalMatching: jest.fn(),
              promoteMatchedPairs: jest.fn().mockResolvedValue({ promoted: 12, skipped: 3 }),
            },
          },
        ],
      }).compile();

      processor = module.get(MaintenanceProcessor);
      const svc = module.get(EventMatcherService) as jest.Mocked<
        Pick<EventMatcherService, 'promoteMatchedPairs'>
      >;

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
      const chain = makeUpdateChain([]);
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          MaintenanceProcessor,
          { provide: DATABASE_CONNECTION, useValue: { update: chain.update } },
          {
            provide: EventMatcherService,
            useValue: { runIncrementalMatching: jest.fn() },
          },
        ],
      }).compile();

      processor = module.get(MaintenanceProcessor);
      await expect(processor.process(makeJob('unknown-job'))).rejects.toThrow(
        'Unknown maintenance job type: unknown-job',
      );
    });
  });
});

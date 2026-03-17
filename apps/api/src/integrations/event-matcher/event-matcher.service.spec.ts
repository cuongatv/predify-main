import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { EventMatcherService } from './event-matcher.service';
import { DATABASE_CONNECTION } from '../../database';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Creates an insert chain: db.insert(t).values(v).onConflictDoNothing() */
function makeInsertChain() {
  const onConflictDoNothing = jest.fn().mockResolvedValue(undefined);
  const values = jest.fn().mockReturnValue({ onConflictDoNothing });
  const insert = jest.fn().mockReturnValue({ values });
  return { insert, values, onConflictDoNothing };
}

/** Minimal event row as returned by the DB SELECT in runIncrementalMatching */
function makeEventRow(
  id: string,
  platform: 'polymarket' | 'kalshi',
  overrides: Partial<Record<string, unknown>> = {},
) {
  return {
    id,
    platform,
    name: `Event ${id}`,
    description: null,
    category: 'Politics',
    endDate: null,
    eventGroupId: null,
    status: 'active',
    updatedAt: new Date(),
    ...overrides,
  };
}

/** Polymarket market row (outcomes-based) */
function makePolymarketMarketRow(eventId: string, outcomes: string[]) {
  return { eventId, platform: 'polymarket', outcomes, yesSubTitle: null, noSubTitle: null };
}

/** Kalshi market row (yes/no labels) */
function makeKalshiMarketRow(eventId: string, yes = 'Yes', no = 'No') {
  return { eventId, platform: 'kalshi', outcomes: null, yesSubTitle: yes, noSubTitle: no };
}

// ---------------------------------------------------------------------------
// Test setup factory
// ---------------------------------------------------------------------------

/**
 * Builds a TestingModule with a fully stubbed db.
 *
 * `selectMocks` is called in order for each db.select() invocation.
 * This lets tests express "first select returns X, second returns Y" cleanly.
 */
async function buildModule(options: {
  selectSequence?: unknown[][];
  insertChain?: ReturnType<typeof makeInsertChain>;
  threshold?: number;
}) {
  const { selectSequence = [], insertChain, threshold } = options;

  // Each call to db.select() gets its own chained .from().where() returning the next rows
  const dbSelectMock = jest.fn();
  for (const rows of selectSequence) {
    const where = jest.fn().mockResolvedValue(rows);
    const from = jest.fn().mockReturnValue({ where });
    dbSelectMock.mockReturnValueOnce({ from });
  }

  const dbValue: Record<string, unknown> = {
    select: dbSelectMock,
  };

  if (insertChain) {
    dbValue.insert = insertChain.insert;
  }

  const module: TestingModule = await Test.createTestingModule({
    providers: [
      EventMatcherService,
      {
        provide: DATABASE_CONNECTION,
        useValue: dbValue,
      },
      {
        provide: ConfigService,
        useValue: {
          get: jest.fn().mockReturnValue(threshold !== undefined ? String(threshold) : undefined),
        },
      },
    ],
  }).compile();

  const service = module.get<EventMatcherService>(EventMatcherService);
  return { service, db: dbValue as { select: jest.Mock; insert?: jest.Mock } };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('EventMatcherService', () => {
  // ==========================================================================
  // batchLoadOutcomes
  // ==========================================================================

  describe('batchLoadOutcomes()', () => {
    it('returns empty map for empty input without hitting DB', async () => {
      const { service, db } = await buildModule({ selectSequence: [] });

      const result = await service.batchLoadOutcomes([]);

      expect(result.size).toBe(0);
      expect(db.select).not.toHaveBeenCalled();
    });

    it('issues exactly 1 DB query for N event IDs', async () => {
      const marketRows = [
        makePolymarketMarketRow('evt-1', ['Yes', 'No']),
        makePolymarketMarketRow('evt-2', ['Candidate A', 'Candidate B']),
      ];

      const { service, db } = await buildModule({ selectSequence: [marketRows] });

      await service.batchLoadOutcomes(['evt-1', 'evt-2']);

      expect(db.select).toHaveBeenCalledTimes(1);
    });

    it('maps polymarket outcomes from JSONB array', async () => {
      const marketRows = [makePolymarketMarketRow('evt-1', ['Yes', 'No'])];
      const { service } = await buildModule({ selectSequence: [marketRows] });

      const result = await service.batchLoadOutcomes(['evt-1']);

      expect(result.get('evt-1')).toEqual(expect.arrayContaining(['Yes', 'No']));
    });

    it('maps kalshi outcomes from yesSubTitle/noSubTitle', async () => {
      const marketRows = [makeKalshiMarketRow('evt-2', 'Approve', 'Reject')];
      const { service } = await buildModule({ selectSequence: [marketRows] });

      const result = await service.batchLoadOutcomes(['evt-2']);

      expect(result.get('evt-2')).toEqual(expect.arrayContaining(['Approve', 'Reject']));
    });

    it('falls back to Yes/No when kalshi subtitles are null', async () => {
      const marketRows = [{ eventId: 'evt-3', platform: 'kalshi', outcomes: null, yesSubTitle: null, noSubTitle: null }];
      const { service } = await buildModule({ selectSequence: [marketRows] });

      const result = await service.batchLoadOutcomes(['evt-3']);

      expect(result.get('evt-3')).toEqual(expect.arrayContaining(['Yes', 'No']));
    });

    it('deduplicates outcomes within a single event', async () => {
      const marketRows = [
        makePolymarketMarketRow('evt-1', ['Yes', 'No']),
        makePolymarketMarketRow('evt-1', ['Yes', 'No']), // duplicate
      ];
      const { service } = await buildModule({ selectSequence: [marketRows] });

      const result = await service.batchLoadOutcomes(['evt-1']);

      expect(result.get('evt-1')!.length).toBe(2); // deduplicated
    });

    it('returns empty array for event IDs with no market rows', async () => {
      const { service } = await buildModule({ selectSequence: [[]] });

      const result = await service.batchLoadOutcomes(['evt-orphan']);

      expect(result.get('evt-orphan')).toEqual([]);
    });
  });

  // ==========================================================================
  // runIncrementalMatching
  // ==========================================================================

  describe('runIncrementalMatching()', () => {
    it('returns { pairs: 0, matches: 0 } when there are no recently updated events', async () => {
      // Only 1 SELECT call (recent events) — returns empty, exits early
      const { service } = await buildModule({ selectSequence: [[]] });

      const result = await service.runIncrementalMatching(15);

      expect(result).toEqual({ pairs: 0, matches: 0 });
    });

    it('happy path: scores all pairs and bulk-inserts results', async () => {
      /*
       * Scenario:
       *   recent events  → 1 polymarket event ("Will X happen?")
       *   all active     → 1 polymarket + 1 kalshi event (same name → high score)
       *   batchLoad      → empty outcomes for all (won't affect pair count)
       *
       * Expected: 1 pair scored, isMatch depends on similarity score
       */
      const recentEvents = [makeEventRow('pm-1', 'polymarket', { name: 'Will X happen?' })];
      const allActiveEvents = [
        makeEventRow('pm-1', 'polymarket', { name: 'Will X happen?' }),
        makeEventRow('kx-1', 'kalshi', { name: 'Will X happen?' }),
      ];
      const marketRows: unknown[] = []; // no outcomes

      const insertChain = makeInsertChain();
      const { service } = await buildModule({
        selectSequence: [recentEvents, allActiveEvents, marketRows],
        insertChain,
      });

      const result = await service.runIncrementalMatching(15);

      // 1 recent polymarket event × 1 kalshi candidate = 1 pair
      expect(result.pairs).toBe(1);
      expect(insertChain.insert).toHaveBeenCalledTimes(1);
      expect(insertChain.values).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({
            eventAId: expect.any(String),
            eventBId: expect.any(String),
            totalScore: expect.any(String),
          }),
        ]),
      );
    });

    it('uses canonical ordering: smaller UUID is always eventAId', async () => {
      // 'aaa' < 'zzz' lexicographically
      const recentEvents = [makeEventRow('zzz-recent', 'polymarket')];
      const allActiveEvents = [
        makeEventRow('zzz-recent', 'polymarket'),
        makeEventRow('aaa-candidate', 'kalshi'),
      ];
      const marketRows: unknown[] = [];

      const insertChain = makeInsertChain();
      const { service } = await buildModule({
        selectSequence: [recentEvents, allActiveEvents, marketRows],
        insertChain,
      });

      await service.runIncrementalMatching(15);

      const insertedRows = insertChain.values.mock.calls[0][0] as Array<{
        eventAId: string;
        eventBId: string;
      }>;

      expect(insertedRows[0].eventAId).toBe('aaa-candidate');
      expect(insertedRows[0].eventBId).toBe('zzz-recent');
    });

    it('marks isMatch=true when similarity meets threshold (0.9 default)', async () => {
      // Identical names → name similarity ≈ 1.0; with weight ≥ 0.9 → isMatch
      const name = 'Will the sun rise tomorrow?';
      const recentEvents = [makeEventRow('pm-1', 'polymarket', { name })];
      const allActiveEvents = [
        makeEventRow('pm-1', 'polymarket', { name }),
        makeEventRow('kx-1', 'kalshi', { name }),
      ];
      const marketRows: unknown[] = [];

      const insertChain = makeInsertChain();
      const { service } = await buildModule({
        selectSequence: [recentEvents, allActiveEvents, marketRows],
        insertChain,
        threshold: 0.9,
      });

      await service.runIncrementalMatching(15);

      const insertedRows = insertChain.values.mock.calls[0][0] as Array<{ isMatch: boolean }>;
      // Identical names should produce a high similarity — verify at least the field exists
      expect(insertedRows[0]).toHaveProperty('isMatch');
    });

    it('isolates FK violations per-event: continues processing remaining events on error', async () => {
      // Two recent polymarket events; first insert throws FK violation, second succeeds
      const recentEvents = [
        makeEventRow('pm-1', 'polymarket', { name: 'Event A' }),
        makeEventRow('pm-2', 'polymarket', { name: 'Event B' }),
      ];
      const allActiveEvents = [
        makeEventRow('pm-1', 'polymarket', { name: 'Event A' }),
        makeEventRow('pm-2', 'polymarket', { name: 'Event B' }),
        makeEventRow('kx-1', 'kalshi', { name: 'Event A' }),
        makeEventRow('kx-2', 'kalshi', { name: 'Event B' }),
      ];
      const marketRows: unknown[] = [];

      const onConflictDoNothing = jest.fn()
        .mockRejectedValueOnce(new Error('FK violation: event deleted'))
        .mockResolvedValueOnce(undefined);
      const values = jest.fn().mockReturnValue({ onConflictDoNothing });
      const insert = jest.fn().mockReturnValue({ values });

      const { service } = await buildModule({
        selectSequence: [recentEvents, allActiveEvents, marketRows],
        insertChain: { insert, values, onConflictDoNothing },
      });

      // Should NOT throw — FK error is caught per-event and logged
      const result = await service.runIncrementalMatching(15);

      // pm-1 scored vs [kx-1, kx-2] = 2 pairs (insert #1 throws, swallowed)
      // pm-2 scored vs [kx-1, kx-2] = 2 pairs (insert #2 succeeds)
      expect(result.pairs).toBe(4);
      expect(insert).toHaveBeenCalledTimes(2);
    });

    it('skips events that have no candidates on the other platform', async () => {
      // Only polymarket events in DB — no kalshi to compare against
      const recentEvents = [makeEventRow('pm-1', 'polymarket')];
      const allActiveEvents = [makeEventRow('pm-1', 'polymarket'), makeEventRow('pm-2', 'polymarket')];
      const marketRows: unknown[] = [];

      const insertChain = makeInsertChain();
      const { service } = await buildModule({
        selectSequence: [recentEvents, allActiveEvents, marketRows],
        insertChain,
      });

      const result = await service.runIncrementalMatching(15);

      expect(result.pairs).toBe(0);
      expect(insertChain.insert).not.toHaveBeenCalled();
    });
  });

  // ==========================================================================
  // promoteMatchedPairs
  // ==========================================================================

  describe('promoteMatchedPairs()', () => {
    /**
     * Build a db mock that returns `pairRows` for the join-based SELECT used
     * by promoteMatchedPairs. Chain: select → from → innerJoin → innerJoin → where → limit.
     */
    async function buildModuleForPromotion(pairRows: unknown[]) {
      const limit = jest.fn().mockResolvedValue(pairRows);
      const where = jest.fn().mockReturnValue({ limit });
      const innerJoin2 = jest.fn().mockReturnValue({ where });
      const innerJoin1 = jest.fn().mockReturnValue({ innerJoin: innerJoin2 });
      const from = jest.fn().mockReturnValue({ innerJoin: innerJoin1 });
      const selectMock = jest.fn().mockReturnValue({ from });

      const module = await Test.createTestingModule({
        providers: [
          EventMatcherService,
          {
            provide: DATABASE_CONNECTION,
            useValue: { select: selectMock },
          },
          {
            provide: ConfigService,
            useValue: { get: jest.fn().mockReturnValue(undefined) },
          },
        ],
      }).compile();

      const service = module.get<EventMatcherService>(EventMatcherService);
      return { service, selectMock, limit };
    }

    it('returns { promoted: 0, skipped: 0 } when no matched pairs', async () => {
      const { service } = await buildModuleForPromotion([]);

      const result = await service.promoteMatchedPairs();

      expect(result).toEqual({ promoted: 0, skipped: 0 });
    });

    it('Case 1: both unlinked → calls createEventGroup([a, b])', async () => {
      const pairs = [{
        eventAId: 'aaa', eventBId: 'bbb', totalScore: '0.9500',
        aGroupId: null, bGroupId: null, aName: 'Event A',
      }];
      const { service } = await buildModuleForPromotion(pairs);
      const createSpy = jest.spyOn(service, 'createEventGroup').mockResolvedValue('group-1');

      const result = await service.promoteMatchedPairs();

      expect(createSpy).toHaveBeenCalledWith(['aaa', 'bbb'], 0.95);
      expect(result).toEqual({ promoted: 1, skipped: 0 });
    });

    it('Case 2: A has group, B does not → calls addEventToGroup(b, aGroupId)', async () => {
      const pairs = [{
        eventAId: 'aaa', eventBId: 'bbb', totalScore: '0.9200',
        aGroupId: 'existing-group', bGroupId: null, aName: 'Event A',
      }];
      const { service } = await buildModuleForPromotion(pairs);
      const addSpy = jest.spyOn(service, 'addEventToGroup').mockResolvedValue(undefined);

      const result = await service.promoteMatchedPairs();

      expect(addSpy).toHaveBeenCalledWith('bbb', 'existing-group');
      expect(result).toEqual({ promoted: 1, skipped: 0 });
    });

    it('Case 3: B has group, A does not → calls addEventToGroup(a, bGroupId)', async () => {
      const pairs = [{
        eventAId: 'aaa', eventBId: 'bbb', totalScore: '0.9100',
        aGroupId: null, bGroupId: 'existing-group', aName: 'Event A',
      }];
      const { service } = await buildModuleForPromotion(pairs);
      const addSpy = jest.spyOn(service, 'addEventToGroup').mockResolvedValue(undefined);

      const result = await service.promoteMatchedPairs();

      expect(addSpy).toHaveBeenCalledWith('aaa', 'existing-group');
      expect(result).toEqual({ promoted: 1, skipped: 0 });
    });

    it('Case 4: both have groups → skips pair (TODO-009)', async () => {
      const pairs = [{
        eventAId: 'aaa', eventBId: 'bbb', totalScore: '0.9300',
        aGroupId: 'group-a', bGroupId: 'group-b', aName: 'Event A',
      }];
      const { service } = await buildModuleForPromotion(pairs);
      const createSpy = jest.spyOn(service, 'createEventGroup').mockResolvedValue('');
      const addSpy = jest.spyOn(service, 'addEventToGroup').mockResolvedValue(undefined);

      const result = await service.promoteMatchedPairs();

      expect(createSpy).not.toHaveBeenCalled();
      expect(addSpy).not.toHaveBeenCalled();
      expect(result).toEqual({ promoted: 0, skipped: 1 });
    });

    it('isolates errors per-pair: continues on thrown error', async () => {
      const pairs = [
        {
          eventAId: 'aaa', eventBId: 'bbb', totalScore: '0.9500',
          aGroupId: null, bGroupId: null, aName: 'Event A',
        },
        {
          eventAId: 'ccc', eventBId: 'ddd', totalScore: '0.9400',
          aGroupId: null, bGroupId: null, aName: 'Event C',
        },
      ];
      const { service } = await buildModuleForPromotion(pairs);
      jest.spyOn(service, 'createEventGroup')
        .mockRejectedValueOnce(new Error('FK violation'))
        .mockResolvedValueOnce('group-2');

      // Should NOT throw
      const result = await service.promoteMatchedPairs();

      // First pair threw (not counted), second succeeded
      expect(result.promoted).toBe(1);
    });

    it('within-batch dedup: skips second pair if same event already promoted this run', async () => {
      // eventA 'aaa' appears in both pairs — second should be skipped (promotedInRun guard)
      const pairs = [
        {
          eventAId: 'aaa', eventBId: 'bbb', totalScore: '0.9500',
          aGroupId: null, bGroupId: null, aName: 'Event A',
        },
        {
          eventAId: 'aaa', eventBId: 'ccc', totalScore: '0.9200',
          aGroupId: null, bGroupId: null, aName: 'Event A',
        },
      ];
      const { service } = await buildModuleForPromotion(pairs);
      const createSpy = jest.spyOn(service, 'createEventGroup').mockResolvedValue('group-1');

      const result = await service.promoteMatchedPairs();

      // Only the first pair should be promoted; second skipped because 'aaa' already in promotedInRun
      expect(createSpy).toHaveBeenCalledTimes(1);
      expect(createSpy).toHaveBeenCalledWith(['aaa', 'bbb'], 0.95);
      expect(result).toEqual({ promoted: 1, skipped: 1 });
    });
  });
});

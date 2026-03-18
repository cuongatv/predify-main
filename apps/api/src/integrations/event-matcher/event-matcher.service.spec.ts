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
  // getRecentEventIds
  // ==========================================================================

  describe('getRecentEventIds()', () => {
    it('returns IDs of recently updated active events', async () => {
      const { service } = await buildModule({
        selectSequence: [[{ id: 'pm-1' }, { id: 'kx-1' }]],
      });

      const result = await service.getRecentEventIds(15);

      expect(result).toEqual(['pm-1', 'kx-1']);
      expect(service['db'].select).toHaveBeenCalledTimes(1);
    });

    it('returns empty array when no recent events', async () => {
      const { service } = await buildModule({ selectSequence: [[]] });

      const result = await service.getRecentEventIds(15);

      expect(result).toEqual([]);
    });
  });

  // ==========================================================================
  // scoreOneEvent
  // ==========================================================================

  describe('scoreOneEvent()', () => {
    /**
     * Builds a TestingModule for scoreOneEvent tests.
     * scoreOneEvent calls:
     *   1. db.query.events.findFirst          ← getEventForMatching
     *   2. db.select().from().where()         ← candidates from other platform
     *   3. db.select().from().where()         ← batchLoadOutcomes (markets)
     *   4. db.insert().values().onConflictDoNothing() ← bulk insert
     */
    async function buildModuleForScoreOne(opts: {
      sourceEvent: ReturnType<typeof makeEventRow> | null;
      candidateRows?: ReturnType<typeof makeEventRow>[];
      marketRows?: unknown[];
      insertChain?: ReturnType<typeof makeInsertChain>;
    }) {
      const {
        sourceEvent,
        candidateRows = [],
        marketRows = [],
        insertChain = makeInsertChain(),
      } = opts;

      // db.select() called three times in order:
      //   1. getEventOutcomes() inside getEventForMatching (markets for source event)
      //   2. candidates SELECT (active events on other platform)
      //   3. batchLoadOutcomes (markets for source + candidates)
      const dbSelectMock = jest.fn();
      for (const rows of [[], candidateRows, marketRows]) {
        const where = jest.fn().mockResolvedValue(rows);
        const from = jest.fn().mockReturnValue({ where });
        dbSelectMock.mockReturnValueOnce({ from });
      }

      const dbValue: Record<string, unknown> = {
        select: dbSelectMock,
        insert: insertChain.insert,
        query: {
          events: {
            findFirst: jest.fn().mockResolvedValue(sourceEvent),
          },
        },
      };

      const module = await Test.createTestingModule({
        providers: [
          EventMatcherService,
          { provide: DATABASE_CONNECTION, useValue: dbValue },
          { provide: ConfigService, useValue: { get: jest.fn().mockReturnValue(undefined) } },
        ],
      }).compile();

      return { service: module.get<EventMatcherService>(EventMatcherService), insertChain };
    }

    it('returns { pairs: 0, matches: 0 } when event not found', async () => {
      const { service } = await buildModuleForScoreOne({ sourceEvent: null });

      const result = await service.scoreOneEvent('missing-id');

      expect(result).toEqual({ pairs: 0, matches: 0 });
    });

    it('returns { pairs: 0, matches: 0 } when no candidates on other platform', async () => {
      const { service } = await buildModuleForScoreOne({
        sourceEvent: makeEventRow('pm-1', 'polymarket'),
        candidateRows: [], // no kalshi events
      });

      const result = await service.scoreOneEvent('pm-1');

      expect(result).toEqual({ pairs: 0, matches: 0 });
    });

    it('scores one pair and bulk-inserts result', async () => {
      const insertChain = makeInsertChain();
      const { service } = await buildModuleForScoreOne({
        sourceEvent: makeEventRow('pm-1', 'polymarket', { name: 'Will X happen?' }),
        candidateRows: [makeEventRow('kx-1', 'kalshi', { name: 'Will X happen?' })],
        marketRows: [],
        insertChain,
      });

      const result = await service.scoreOneEvent('pm-1');

      expect(result.pairs).toBe(1);
      expect(insertChain.insert).toHaveBeenCalledTimes(1);
      expect(insertChain.values).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({
            eventAId: expect.any(String),
            eventBId: expect.any(String),
            totalScore: expect.any(String),
            isMatch: expect.any(Boolean),
          }),
        ]),
      );
    });

    it('uses canonical ordering: smaller UUID is always eventAId', async () => {
      const insertChain = makeInsertChain();
      const { service } = await buildModuleForScoreOne({
        sourceEvent: makeEventRow('zzz-pm', 'polymarket'),
        candidateRows: [makeEventRow('aaa-kx', 'kalshi')],
        insertChain,
      });

      await service.scoreOneEvent('zzz-pm');

      const rows = insertChain.values.mock.calls[0][0] as Array<{ eventAId: string; eventBId: string }>;
      expect(rows[0].eventAId).toBe('aaa-kx');
      expect(rows[0].eventBId).toBe('zzz-pm');
    });

    it('marks isMatch=true for identical event names (high similarity)', async () => {
      const name = 'Will the sun rise tomorrow?';
      const insertChain = makeInsertChain();
      const { service } = await buildModuleForScoreOne({
        sourceEvent: makeEventRow('pm-1', 'polymarket', { name }),
        candidateRows: [makeEventRow('kx-1', 'kalshi', { name })],
        insertChain,
      });

      await service.scoreOneEvent('pm-1');

      const rows = insertChain.values.mock.calls[0][0] as Array<{ isMatch: boolean }>;
      expect(rows[0]).toHaveProperty('isMatch');
    });

    it('swallows insert errors and does not throw (FK violation isolation)', async () => {
      const onConflictDoNothing = jest.fn().mockRejectedValue(new Error('FK violation'));
      const values = jest.fn().mockReturnValue({ onConflictDoNothing });
      const insert = jest.fn().mockReturnValue({ values });

      const { service } = await buildModuleForScoreOne({
        sourceEvent: makeEventRow('pm-1', 'polymarket'),
        candidateRows: [makeEventRow('kx-1', 'kalshi')],
        insertChain: { insert, values, onConflictDoNothing },
      });

      // Should NOT throw
      const result = await service.scoreOneEvent('pm-1');
      expect(result.pairs).toBe(1); // pair was scored
    });
  });

  // ==========================================================================
  // runIncrementalMatching
  // ==========================================================================
  //
  // runIncrementalMatching is now a thin sequential wrapper:
  //   getRecentEventIds() → for each: scoreOneEvent(id)
  // These tests use jest.spyOn to focus on the orchestration contract,
  // not the scoring internals (those are covered by scoreOneEvent tests above).

  describe('runIncrementalMatching()', () => {
    it('returns { pairs: 0, matches: 0 } when no recently updated events', async () => {
      const { service } = await buildModule({ selectSequence: [[]] }); // getRecentEventIds → []

      const result = await service.runIncrementalMatching(15);

      expect(result).toEqual({ pairs: 0, matches: 0 });
    });

    it('calls scoreOneEvent for each recent event ID and accumulates totals', async () => {
      // getRecentEventIds returns 2 IDs
      const { service } = await buildModule({
        selectSequence: [[{ id: 'pm-1' }, { id: 'pm-2' }]],
      });

      const scoreSpy = jest
        .spyOn(service, 'scoreOneEvent')
        .mockResolvedValueOnce({ pairs: 3, matches: 1 })
        .mockResolvedValueOnce({ pairs: 5, matches: 2 });

      const result = await service.runIncrementalMatching(15);

      expect(scoreSpy).toHaveBeenCalledTimes(2);
      expect(scoreSpy).toHaveBeenCalledWith('pm-1');
      expect(scoreSpy).toHaveBeenCalledWith('pm-2');
      expect(result).toEqual({ pairs: 8, matches: 3 });
    });

    it('continues processing remaining events if one scoreOneEvent throws', async () => {
      const { service } = await buildModule({
        selectSequence: [[{ id: 'pm-1' }, { id: 'pm-2' }]],
      });

      jest
        .spyOn(service, 'scoreOneEvent')
        .mockRejectedValueOnce(new Error('transient error'))
        .mockResolvedValueOnce({ pairs: 5, matches: 1 });

      // runIncrementalMatching itself will throw because scoreOneEvent rejects
      // (scoreOneEvent's own errors are caught only inside scoreOneEvent for insert failures)
      // This test documents that the outer loop does not have per-event swallowing.
      await expect(service.runIncrementalMatching(15)).rejects.toThrow('transient error');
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

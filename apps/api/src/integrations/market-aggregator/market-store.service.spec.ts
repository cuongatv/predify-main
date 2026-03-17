import { Test, TestingModule } from '@nestjs/testing';
import { MarketStoreService } from './market-store.service';
import { DATABASE_CONNECTION } from '../../database';
import { TransformedEvent, TransformedSeries } from '../types';

const makeSeries = (): TransformedSeries => ({
  ticker: 'KXTEST',
  name: 'Test Series',
  description: 'A test series',
  category: 'Politics',
  metadata: null,
});

const makeEvent = (): TransformedEvent => ({
  platform: 'polymarket',
  externalId: 'ext-abc123',
  name: 'Will X happen?',
  description: null,
  category: 'Politics',
  status: 'active',
  startDate: null,
  endDate: null,
  slug: 'will-x-happen',
  eventTicker: null,
  seriesTicker: null,
  mutuallyExclusive: null,
  icon: null,
  metadata: null,
  markets: [
    {
      platform: 'polymarket',
      externalId: 'mkt-abc123',
      name: 'Yes outcome',
      description: null,
      question: 'Will X happen?',
      status: 'active',
      openTime: null,
      closeTime: null,
      expirationTime: null,
      resolutionSource: null,
      result: null,
      conditionId: 'cond-abc',
      marketSlug: 'will-x-happen-yes',
      ticker: null,
      marketType: null,
      outcomes: ['Yes', 'No'],
      outcomePrices: [0.6, 0.4],
      clobTokenIds: null,
      yesBid: null,
      yesAsk: null,
      noBid: null,
      noAsk: null,
      yesSubTitle: null,
      noSubTitle: null,
      lastPrice: 0.6,
      bestBid: 0.59,
      bestAsk: 0.61,
      totalVolume: '10000',
      volume24h: '500',
      volume1w: '2000',
      volume1m: '8000',
      totalLiquidity: '5000',
      icon: null,
      tags: null,
      metadata: null,
    },
  ],
});

/**
 * Creates a fully stubbed Drizzle insert chain:
 *   db.insert(table).values(v).onConflictDoUpdate(opts).returning()
 * and returns the `returning` mock so tests can configure the resolved value.
 */
function makeInsertChain(returningMock: jest.Mock) {
  const onConflictDoUpdate = jest.fn().mockReturnValue({ returning: returningMock });
  const values = jest.fn().mockReturnValue({ onConflictDoUpdate });
  const insert = jest.fn().mockReturnValue({ values });
  return { insert, values, onConflictDoUpdate, returning: returningMock };
}

describe('MarketStoreService', () => {
  let service: MarketStoreService;
  let mockDb: { insert: jest.Mock; select: jest.Mock };

  beforeEach(async () => {
    // Default insert chain — tests override as needed
    const defaultReturning = jest.fn().mockResolvedValue([]);
    const defaultChain = makeInsertChain(defaultReturning);

    mockDb = {
      insert: defaultChain.insert,
      select: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MarketStoreService,
        {
          provide: DATABASE_CONNECTION,
          useValue: mockDb,
        },
      ],
    }).compile();

    service = module.get<MarketStoreService>(MarketStoreService);
  });

  describe('upsertSeries()', () => {
    it('calls db.insert with onConflictDoUpdate targeting ticker and returns id', async () => {
      const returnedId = 'series-uuid-123';
      const returning = jest.fn().mockResolvedValue([{ id: returnedId }]);
      const chain = makeInsertChain(returning);
      mockDb.insert = chain.insert;

      const result = await service.upsertSeries(makeSeries());

      expect(mockDb.insert).toHaveBeenCalledWith(expect.anything());
      expect(chain.onConflictDoUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          target: expect.arrayContaining([expect.anything()]),
          set: expect.objectContaining({ updatedAt: expect.anything() }),
        }),
      );
      expect(result).toBe(returnedId);
    });

    it('throws when db.insert rejects', async () => {
      const returning = jest.fn().mockRejectedValue(new Error('Series insert failed'));
      const chain = makeInsertChain(returning);
      mockDb.insert = chain.insert;

      await expect(service.upsertSeries(makeSeries())).rejects.toThrow('Series insert failed');
    });
  });

  describe('upsertEvent()', () => {
    it('calls db.insert twice (event + market), returns correct result', async () => {
      const eventId = 'event-uuid-456';
      const createdAt = new Date(); // now → isNewEvent = true

      // We need insert to return different values on first (event) and second (market) calls
      const eventReturning = jest.fn().mockResolvedValue([{ id: eventId, createdAt }]);
      const marketReturning = jest.fn().mockResolvedValue([]);

      let callCount = 0;
      mockDb.insert = jest.fn().mockImplementation(() => {
        const returning = callCount === 0 ? eventReturning : marketReturning;
        callCount++;
        return {
          values: jest.fn().mockReturnValue({
            onConflictDoUpdate: jest.fn().mockReturnValue({ returning }),
          }),
        };
      });

      // No series lookup for polymarket events
      mockDb.select = jest.fn().mockReturnValue({
        from: jest.fn().mockReturnValue({
          where: jest.fn().mockReturnValue({
            limit: jest.fn().mockResolvedValue([]),
          }),
        }),
      });

      const result = await service.upsertEvent(makeEvent());

      // insert called twice: once for event, once for market
      expect(mockDb.insert).toHaveBeenCalledTimes(2);
      expect(result.eventId).toBe(eventId);
      expect(result.marketsCount).toBe(1);
    });

    it('upsertEvent throws when event db.insert rejects', async () => {
      mockDb.insert = jest.fn().mockReturnValue({
        values: jest.fn().mockReturnValue({
          onConflictDoUpdate: jest.fn().mockReturnValue({
            returning: jest.fn().mockRejectedValue(new Error('DB insert failed')),
          }),
        }),
      });

      mockDb.select = jest.fn().mockReturnValue({
        from: jest.fn().mockReturnValue({
          where: jest.fn().mockReturnValue({
            limit: jest.fn().mockResolvedValue([]),
          }),
        }),
      });

      await expect(service.upsertEvent(makeEvent())).rejects.toThrow('DB insert failed');
    });
  });
});

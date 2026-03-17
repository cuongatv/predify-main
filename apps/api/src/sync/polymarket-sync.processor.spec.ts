import { Test, TestingModule } from '@nestjs/testing';
import { PolymarketSyncProcessor } from './polymarket-sync.processor';
import { PolymarketService } from '../integrations/polymarket/polymarket.service';
import { MarketStoreService } from '../integrations/market-aggregator/market-store.service';
import { TransformedEvent } from '../integrations/types';
import { Job } from 'bullmq';

const makeEvent = (id: string): TransformedEvent => ({
  platform: 'polymarket',
  externalId: id,
  name: `Event ${id}`,
  description: null,
  category: 'Politics',
  status: 'active',
  startDate: null,
  endDate: null,
  slug: null,
  eventTicker: null,
  seriesTicker: null,
  mutuallyExclusive: null,
  icon: null,
  metadata: null,
  markets: [
    {
      platform: 'polymarket',
      externalId: `market-${id}`,
      name: `Market for ${id}`,
      description: null,
      question: null,
      status: 'active',
      openTime: null,
      closeTime: null,
      expirationTime: null,
      resolutionSource: null,
      result: null,
      conditionId: null,
      marketSlug: null,
      ticker: null,
      marketType: null,
      outcomes: null,
      outcomePrices: null,
      clobTokenIds: null,
      yesBid: null,
      yesAsk: null,
      noBid: null,
      noAsk: null,
      yesSubTitle: null,
      noSubTitle: null,
      lastPrice: null,
      bestBid: null,
      bestAsk: null,
      totalVolume: '0',
      volume24h: '0',
      volume1w: '0',
      volume1m: '0',
      totalLiquidity: '0',
      icon: null,
      tags: null,
      metadata: null,
    },
  ],
});

/** Helper: create a mock async generator yielding the given pages */
async function* makePagedGenerator(pages: TransformedEvent[][]) {
  for (const page of pages) {
    yield page;
  }
}

const mockJob = { id: 'test-job-1' } as Job;

describe('PolymarketSyncProcessor', () => {
  let processor: PolymarketSyncProcessor;
  let polymarketService: jest.Mocked<PolymarketService>;
  let marketStore: jest.Mocked<MarketStoreService>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PolymarketSyncProcessor,
        {
          provide: PolymarketService,
          useValue: {
            fetchAllEvents: jest.fn(),
          },
        },
        {
          provide: MarketStoreService,
          useValue: {
            upsertEvent: jest.fn(),
          },
        },
      ],
    }).compile();

    processor = module.get<PolymarketSyncProcessor>(PolymarketSyncProcessor);
    polymarketService = module.get(PolymarketService);
    marketStore = module.get(MarketStoreService);
  });

  describe('process()', () => {
    it('single page: fetches 3 events, upserts all, returns correct counts', async () => {
      const events = [makeEvent('a'), makeEvent('b'), makeEvent('c')];
      polymarketService.fetchAllEvents.mockReturnValue(makePagedGenerator([events]));
      marketStore.upsertEvent
        .mockResolvedValueOnce({ eventId: 'id-a', marketsCount: 2 })
        .mockResolvedValueOnce({ eventId: 'id-b', marketsCount: 1 })
        .mockResolvedValueOnce({ eventId: 'id-c', marketsCount: 3 });

      const result = await processor.process(mockJob);

      expect(marketStore.upsertEvent).toHaveBeenCalledTimes(3);
      expect(result).toEqual({ events: 3, markets: 6 });
    });

    it('multi-page: processes 2 pages, upserts events from both pages', async () => {
      const page1 = [makeEvent('a'), makeEvent('b')];
      const page2 = [makeEvent('c')];
      polymarketService.fetchAllEvents.mockReturnValue(makePagedGenerator([page1, page2]));
      marketStore.upsertEvent
        .mockResolvedValueOnce({ eventId: 'id-a', marketsCount: 1 })
        .mockResolvedValueOnce({ eventId: 'id-b', marketsCount: 2 })
        .mockResolvedValueOnce({ eventId: 'id-c', marketsCount: 1 });

      const result = await processor.process(mockJob);

      expect(marketStore.upsertEvent).toHaveBeenCalledTimes(3);
      expect(result).toEqual({ events: 3, markets: 4 });
    });

    it('partial failure: one upsertEvent throws, other events in chunk still processed', async () => {
      const events = [makeEvent('a'), makeEvent('b'), makeEvent('c')];
      polymarketService.fetchAllEvents.mockReturnValue(makePagedGenerator([events]));
      marketStore.upsertEvent
        .mockResolvedValueOnce({ eventId: 'id-a', marketsCount: 1 })
        .mockRejectedValueOnce(new Error('DB error'))
        .mockResolvedValueOnce({ eventId: 'id-c', marketsCount: 2 });

      const result = await processor.process(mockJob);

      expect(marketStore.upsertEvent).toHaveBeenCalledTimes(3);
      // event b failed but a and c succeeded — markets = 1 + 2
      expect(result).toEqual({ events: 2, markets: 3 });
    });

    it('API error: fetchAllEvents throws, re-throws so BullMQ can retry', async () => {
      async function* errorGenerator() {
        throw new Error('API unavailable');
        yield [] as TransformedEvent[]; // unreachable — satisfies generator type
      }
      polymarketService.fetchAllEvents.mockReturnValue(errorGenerator());

      await expect(processor.process(mockJob)).rejects.toThrow('API unavailable');
      expect(marketStore.upsertEvent).not.toHaveBeenCalled();
    });
  });
});

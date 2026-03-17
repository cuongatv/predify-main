import { Test, TestingModule } from '@nestjs/testing';
import { KalshiSyncProcessor } from './kalshi-sync.processor';
import { KalshiService } from '../integrations/kalshi/kalshi.service';
import { MarketStoreService } from '../integrations/market-aggregator/market-store.service';
import { TransformedEvent, TransformedSeries } from '../integrations/types';
import { Job } from 'bullmq';

const makeSeries = (ticker: string): TransformedSeries => ({
  ticker,
  name: `Series ${ticker}`,
  description: null,
  category: 'Politics',
  metadata: null,
});

const makeEvent = (id: string): TransformedEvent => ({
  platform: 'kalshi',
  externalId: id,
  name: `Event ${id}`,
  description: null,
  category: 'Politics',
  status: 'active',
  startDate: null,
  endDate: null,
  slug: null,
  eventTicker: id,
  seriesTicker: 'KXTEST',
  mutuallyExclusive: false,
  icon: null,
  metadata: null,
  markets: [
    {
      platform: 'kalshi',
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
      ticker: `market-${id}`,
      marketType: 'binary',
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

const mockJob = { id: 'test-job-kalshi-1' } as Job;

describe('KalshiSyncProcessor', () => {
  let processor: KalshiSyncProcessor;
  let kalshiService: jest.Mocked<KalshiService>;
  let marketStore: jest.Mocked<MarketStoreService>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        KalshiSyncProcessor,
        {
          provide: KalshiService,
          useValue: {
            fetchSeries: jest.fn(),
            fetchAllEvents: jest.fn(),
          },
        },
        {
          provide: MarketStoreService,
          useValue: {
            upsertSeries: jest.fn(),
            upsertEvent: jest.fn(),
          },
        },
      ],
    }).compile();

    processor = module.get<KalshiSyncProcessor>(KalshiSyncProcessor);
    kalshiService = module.get(KalshiService);
    marketStore = module.get(MarketStoreService);
  });

  describe('process()', () => {
    it('happy path: upserts series and events from a single page', async () => {
      const seriesList = [makeSeries('KXTEST'), makeSeries('KXOTHER')];
      const events = [makeEvent('KXTEST-A'), makeEvent('KXTEST-B')];

      kalshiService.fetchSeries.mockResolvedValue(seriesList);
      kalshiService.fetchAllEvents.mockReturnValue(makePagedGenerator([events]));
      marketStore.upsertSeries.mockResolvedValue('series-uuid');
      marketStore.upsertEvent
        .mockResolvedValueOnce({ eventId: 'ev-a', marketsCount: 1 })
        .mockResolvedValueOnce({ eventId: 'ev-b', marketsCount: 2 });

      const result = await processor.process(mockJob);

      expect(marketStore.upsertSeries).toHaveBeenCalledTimes(2);
      expect(marketStore.upsertEvent).toHaveBeenCalledTimes(2);
      expect(result).toEqual({ series: 2, events: 2, markets: 3 });
    });

    it('multi-page: processes events across 2 pages', async () => {
      const seriesList = [makeSeries('KXTEST')];
      const page1 = [makeEvent('KXTEST-A')];
      const page2 = [makeEvent('KXTEST-B'), makeEvent('KXTEST-C')];

      kalshiService.fetchSeries.mockResolvedValue(seriesList);
      kalshiService.fetchAllEvents.mockReturnValue(makePagedGenerator([page1, page2]));
      marketStore.upsertSeries.mockResolvedValue('series-uuid');
      marketStore.upsertEvent
        .mockResolvedValueOnce({ eventId: 'ev-a', marketsCount: 1 })
        .mockResolvedValueOnce({ eventId: 'ev-b', marketsCount: 1 })
        .mockResolvedValueOnce({ eventId: 'ev-c', marketsCount: 1 });

      const result = await processor.process(mockJob);

      expect(marketStore.upsertEvent).toHaveBeenCalledTimes(3);
      expect(result).toEqual({ series: 1, events: 3, markets: 3 });
    });

    it('series error continues: one upsertSeries throws, events still processed', async () => {
      const seriesList = [makeSeries('KXGOOD'), makeSeries('KXBAD')];
      const events = [makeEvent('KXGOOD-A')];

      kalshiService.fetchSeries.mockResolvedValue(seriesList);
      kalshiService.fetchAllEvents.mockReturnValue(makePagedGenerator([events]));
      marketStore.upsertSeries
        .mockResolvedValueOnce('series-uuid-good')
        .mockRejectedValueOnce(new Error('Series DB error'));
      marketStore.upsertEvent.mockResolvedValue({ eventId: 'ev-a', marketsCount: 1 });

      const result = await processor.process(mockJob);

      expect(marketStore.upsertSeries).toHaveBeenCalledTimes(2);
      expect(result.series).toBe(1); // only 1 succeeded
      expect(result.events).toBe(1);
      expect(result.markets).toBe(1);
    });

    it('API error: fetchSeries throws, re-throws so BullMQ can retry', async () => {
      kalshiService.fetchSeries.mockRejectedValue(new Error('Kalshi API unavailable'));

      await expect(processor.process(mockJob)).rejects.toThrow('Kalshi API unavailable');
      expect(marketStore.upsertSeries).not.toHaveBeenCalled();
      expect(marketStore.upsertEvent).not.toHaveBeenCalled();
    });
  });
});

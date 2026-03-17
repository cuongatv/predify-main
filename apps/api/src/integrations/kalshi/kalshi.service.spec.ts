import { Test, TestingModule } from '@nestjs/testing';
import { KalshiService } from './kalshi.service';
import { KalshiApiService } from './kalshi-api.service';
import { Kalshi } from '@predify/types';

/** Minimal raw Kalshi event fixture */
const makeRawEvent = (ticker: string): Kalshi.Event =>
  ({
    event_ticker: ticker,
    title: `Event ${ticker}`,
    series_ticker: 'KXTEST',
    mutually_exclusive: false,
    markets: [],
  }) as unknown as Kalshi.Event;

const makeEventsPage = (
  tickers: string[],
  cursor: string,
): Kalshi.ListEventsResponse => ({
  events: tickers.map(makeRawEvent),
  cursor,
});

describe('KalshiService', () => {
  let service: KalshiService;
  let apiService: jest.Mocked<KalshiApiService>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        KalshiService,
        {
          provide: KalshiApiService,
          useValue: {
            getEventsPage: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<KalshiService>(KalshiService);
    apiService = module.get(KalshiApiService);
  });

  describe('fetchAllEvents()', () => {
    it('single page: cursor is empty string → yields one page and stops', async () => {
      apiService.getEventsPage.mockResolvedValueOnce(
        makeEventsPage(['KXTEST-A', 'KXTEST-B'], ''),
      );

      const pages: unknown[][] = [];
      for await (const page of service.fetchAllEvents()) {
        pages.push(page);
      }

      expect(apiService.getEventsPage).toHaveBeenCalledTimes(1);
      expect(apiService.getEventsPage).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'open', with_nested_markets: true }),
      );
      expect(pages).toHaveLength(1);
      expect(pages[0]).toHaveLength(2);
    });

    it('multi-page: follows cursor until cursor is empty', async () => {
      const fullPage = Array.from({ length: 200 }, (_, i) => `KXTEST-${i}`);
      apiService.getEventsPage
        .mockResolvedValueOnce(makeEventsPage(fullPage, 'cursor_abc'))
        .mockResolvedValueOnce(makeEventsPage(['KXTEST-LAST'], ''));

      const pages: unknown[][] = [];
      for await (const page of service.fetchAllEvents()) {
        pages.push(page);
      }

      expect(apiService.getEventsPage).toHaveBeenCalledTimes(2);
      // Second call passes the cursor from page 1
      expect(apiService.getEventsPage).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({ cursor: 'cursor_abc' }),
      );
      expect(pages).toHaveLength(2);
      expect(pages[0]).toHaveLength(200);
      expect(pages[1]).toHaveLength(1);
    });

    it('empty first page: yields nothing', async () => {
      apiService.getEventsPage.mockResolvedValueOnce(makeEventsPage([], ''));

      const pages: unknown[][] = [];
      for await (const page of service.fetchAllEvents()) {
        pages.push(page);
      }

      expect(apiService.getEventsPage).toHaveBeenCalledTimes(1);
      expect(pages).toHaveLength(0);
    });

    it('bypasses cache: calls getEventsPage directly even if called twice in quick succession', async () => {
      apiService.getEventsPage.mockResolvedValue(makeEventsPage(['KXTEST-A'], ''));

      for await (const _ of service.fetchAllEvents()) { /* consume */ }
      for await (const _ of service.fetchAllEvents()) { /* consume */ }

      // Should be called twice — no cache on fetchAllEvents
      expect(apiService.getEventsPage).toHaveBeenCalledTimes(2);
    });
  });
});

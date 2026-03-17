import { Test, TestingModule } from '@nestjs/testing';
import { PolymarketService } from './polymarket.service';
import { PolymarketApiService } from './polymarket-api.service';
import { Polymarket } from '@predify/types';

/** Minimal raw Polymarket event fixture */
const makeRawEvent = (id: string): Polymarket.Event =>
  ({
    id,
    title: `Event ${id}`,
    description: '',
    active: true,
    closed: false,
    archived: false,
    markets: [],
    tags: [],
  }) as unknown as Polymarket.Event;

describe('PolymarketService', () => {
  let service: PolymarketService;
  let apiService: jest.Mocked<PolymarketApiService>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PolymarketService,
        {
          provide: PolymarketApiService,
          useValue: {
            listEvents: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<PolymarketService>(PolymarketService);
    apiService = module.get(PolymarketApiService);
  });

  describe('fetchAllEvents()', () => {
    it('single page: yields one page and stops when response < PAGE_SIZE', async () => {
      // Return 2 events (< 300 PAGE_SIZE) → last page
      apiService.listEvents.mockResolvedValueOnce([makeRawEvent('a'), makeRawEvent('b')]);

      const pages: unknown[][] = [];
      for await (const page of service.fetchAllEvents()) {
        pages.push(page);
      }

      expect(apiService.listEvents).toHaveBeenCalledTimes(1);
      expect(apiService.listEvents).toHaveBeenCalledWith(
        expect.objectContaining({ limit: 300, offset: 0 }),
      );
      expect(pages).toHaveLength(1);
      expect(pages[0]).toHaveLength(2);
    });

    it('multi-page: yields two pages when first page is full (= PAGE_SIZE)', async () => {
      const fullPage = Array.from({ length: 300 }, (_, i) => makeRawEvent(`p1-${i}`));
      const lastPage = [makeRawEvent('p2-a'), makeRawEvent('p2-b')];
      apiService.listEvents
        .mockResolvedValueOnce(fullPage)
        .mockResolvedValueOnce(lastPage);

      const pages: unknown[][] = [];
      for await (const page of service.fetchAllEvents()) {
        pages.push(page);
      }

      expect(apiService.listEvents).toHaveBeenCalledTimes(2);
      // Second call uses offset = 300
      expect(apiService.listEvents).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({ limit: 300, offset: 300 }),
      );
      expect(pages).toHaveLength(2);
      expect(pages[0]).toHaveLength(300);
      expect(pages[1]).toHaveLength(2);
    });

    it('empty first page: yields nothing', async () => {
      apiService.listEvents.mockResolvedValueOnce([]);

      const pages: unknown[][] = [];
      for await (const page of service.fetchAllEvents()) {
        pages.push(page);
      }

      expect(apiService.listEvents).toHaveBeenCalledTimes(1);
      expect(pages).toHaveLength(0);
    });

    it('bypasses cache: calls listEvents directly even if called twice in quick succession', async () => {
      const events = [makeRawEvent('a')];
      apiService.listEvents.mockResolvedValue(events);

      // First pass
      for await (const _ of service.fetchAllEvents()) { /* consume */ }
      // Second pass immediately after — should NOT use cache
      for await (const _ of service.fetchAllEvents()) { /* consume */ }

      // listEvents should be called twice (once per generator invocation), not zero from cache
      expect(apiService.listEvents).toHaveBeenCalledTimes(2);
    });
  });
});

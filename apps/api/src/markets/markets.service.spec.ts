import { Test, TestingModule } from '@nestjs/testing';
import { NotImplementedException, NotFoundException } from '@nestjs/common';
import { MarketsService } from './markets.service';
import { DATABASE_CONNECTION } from '../database';

const mockDb = {
  select: jest.fn().mockReturnThis(),
  from: jest.fn().mockReturnThis(),
  innerJoin: jest.fn().mockReturnThis(),
  where: jest.fn().mockReturnThis(),
  orderBy: jest.fn().mockReturnThis(),
  limit: jest.fn().mockReturnThis(),
  offset: jest.fn().mockReturnThis(),
  query: {
    markets: {
      findFirst: jest.fn(),
    },
  },
};

describe('MarketsService', () => {
  let service: MarketsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MarketsService,
        { provide: DATABASE_CONNECTION, useValue: mockDb },
      ],
    }).compile();

    service = module.get<MarketsService>(MarketsService);
    jest.clearAllMocks();
  });

  describe('getHistory()', () => {
    it('throws NotImplementedException regardless of marketId or query params', async () => {
      await expect(
        service.getHistory('any-market-id', { interval: '1d' })
      ).rejects.toThrow(NotImplementedException);
    });

    it('does not hit the database', async () => {
      await expect(
        service.getHistory('any-market-id', { interval: '1h' })
      ).rejects.toThrow(NotImplementedException);

      expect(mockDb.query.markets.findFirst).not.toHaveBeenCalled();
    });

    it('error message mentions price history', async () => {
      try {
        await service.getHistory('x', { interval: '1w' });
        fail('should have thrown');
      } catch (e) {
        expect(e).toBeInstanceOf(NotImplementedException);
        expect((e as Error).message).toContain('Price history');
      }
    });
  });

  describe('findOne()', () => {
    it('throws NotFoundException when market does not exist', async () => {
      mockDb.query.markets.findFirst.mockResolvedValue(null);

      await expect(service.findOne('nonexistent-id')).rejects.toThrow(
        NotFoundException
      );
    });

    it('does not include contracts in the response', async () => {
      const mockMarket = {
        id: 'market-1',
        externalId: 'ext-1',
        platform: 'polymarket',
        name: 'Test Market',
        description: null,
        question: null,
        status: 'active',
        openTime: null,
        closeTime: null,
        expirationTime: null,
        resolutionSource: null,
        resolvedAt: null,
        result: null,
        ticker: null,
        marketType: null,
        conditionId: null,
        marketSlug: null,
        outcomes: ['Yes', 'No'],
        outcomePrices: [0.6, 0.4],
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
        totalVolume: '1000.00',
        totalLiquidity: '500.00',
        volume24h: '100.00',
        volume1w: '500.00',
        volume1m: '1000.00',
        tags: null,
        metadata: null,
        icon: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        event: {
          id: 'event-1',
          externalId: 'ext-event-1',
          platform: 'polymarket',
          name: 'Test Event',
          description: null,
          category: 'Politics',
          status: 'active',
          startDate: null,
          endDate: null,
          slug: 'test-event',
          eventTicker: null,
          seriesTicker: null,
          mutuallyExclusive: null,
          eventGroup: null,
          series: null,
        },
      };

      mockDb.query.markets.findFirst.mockResolvedValue(mockMarket);

      const result = await service.findOne('market-1');

      expect(result).not.toHaveProperty('contracts');
      expect(result.id).toBe('market-1');
    });
  });
});

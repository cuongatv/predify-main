import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { SeriesService } from './series.service';
import { DATABASE_CONNECTION } from '../database';

const mockSeriesData = {
  id: 'series-1',
  ticker: 'KXPRES-24',
  name: 'Presidential Election 2024',
  description: null,
  category: 'Politics',
  metadata: null,
  createdAt: new Date(),
  updatedAt: new Date(),
  events: [
    {
      id: 'event-1',
      externalId: 'ext-1',
      name: 'Will X win?',
      description: null,
      category: 'Politics',
      status: 'active',
      endDate: null,
      eventTicker: 'KXPRES-24-X',
      seriesTicker: 'KXPRES-24',
      mutuallyExclusive: true,
      markets: [
        {
          id: 'market-1',
          externalId: 'mkt-ext-1',
          name: 'X wins?',
          question: null,
          status: 'active',
          ticker: 'KXPRES-24-X-Y99',
          totalVolume: '5000.00',
          totalLiquidity: '2000.00',
          // contracts field must NOT be present after removal
        },
      ],
    },
  ],
};

const mockDb = {
  select: jest.fn().mockReturnThis(),
  from: jest.fn().mockReturnThis(),
  leftJoin: jest.fn().mockReturnThis(),
  where: jest.fn().mockReturnThis(),
  groupBy: jest.fn().mockReturnThis(),
  orderBy: jest.fn().mockReturnThis(),
  limit: jest.fn().mockReturnThis(),
  offset: jest.fn().mockReturnThis(),
  query: {
    series: {
      findFirst: jest.fn(),
    },
  },
};

describe('SeriesService', () => {
  let service: SeriesService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SeriesService,
        { provide: DATABASE_CONNECTION, useValue: mockDb },
      ],
    }).compile();

    service = module.get<SeriesService>(SeriesService);
    jest.clearAllMocks();
  });

  describe('findByTicker()', () => {
    it('throws NotFoundException when ticker does not exist', async () => {
      mockDb.query.series.findFirst.mockResolvedValue(null);

      await expect(service.findByTicker('NONEXISTENT')).rejects.toThrow(
        NotFoundException
      );
    });

    it('does not include contracts in market response', async () => {
      mockDb.query.series.findFirst.mockResolvedValue(mockSeriesData);

      const result = await service.findByTicker('KXPRES-24');

      expect(result.events[0].markets[0]).not.toHaveProperty('contracts');
    });

    it('does not include contractCount in response', async () => {
      mockDb.query.series.findFirst.mockResolvedValue(mockSeriesData);

      const result = await service.findByTicker('KXPRES-24');

      expect(result).not.toHaveProperty('contractCount');
    });

    it('aggregates volume and liquidity from markets correctly', async () => {
      mockDb.query.series.findFirst.mockResolvedValue(mockSeriesData);

      const result = await service.findByTicker('KXPRES-24');

      expect(result.marketCount).toBe(1);
      expect(result.totalVolume).toBe('5000.00');
      expect(result.totalLiquidity).toBe('2000.00');
    });
  });

  describe('findOne()', () => {
    it('throws NotFoundException when series does not exist', async () => {
      mockDb.query.series.findFirst.mockResolvedValue(null);

      await expect(service.findOne('nonexistent-id')).rejects.toThrow(
        NotFoundException
      );
    });

    it('does not include contractCount in response', async () => {
      mockDb.query.series.findFirst.mockResolvedValue(mockSeriesData);

      const result = await service.findOne('series-1');

      expect(result).not.toHaveProperty('contractCount');
    });
  });
});

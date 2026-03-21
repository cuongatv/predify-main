import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { EventGroupsService } from './event-groups.service';
import { DATABASE_CONNECTION } from '../database';

// Minimal mock that chains correctly for the select builder pattern.
// Typed as Record<string, unknown> to allow mixing jest.Mock methods with
// a thenable 'then' (PromiseLike), which has a different signature.
function makeSelectChain(resolveWith: unknown): Record<string, unknown> {
  const chain: Record<string, unknown> = {};
  const methods = ['select', 'from', 'leftJoin', 'innerJoin', 'where', 'groupBy', 'orderBy', 'limit', 'offset'];
  for (const m of methods) {
    chain[m] = jest.fn().mockReturnValue(chain);
  }
  // Make the chain thenable so await works
  chain['then'] = (
    resolve: (v: unknown) => unknown,
    reject?: (e: unknown) => unknown
  ) => Promise.resolve(resolveWith).then(resolve, reject);
  return chain;
}

describe('EventGroupsService', () => {
  let service: EventGroupsService;
  let mockDb: {
    select: jest.Mock;
    selectDistinct: jest.Mock;
    insert: jest.Mock;
    update: jest.Mock;
    delete: jest.Mock;
    query: { eventGroups: { findFirst: jest.Mock } };
  };

  beforeEach(async () => {
    mockDb = {
      select: jest.fn(),
      selectDistinct: jest.fn(),
      insert: jest.fn().mockReturnThis(),
      update: jest.fn().mockReturnThis(),
      delete: jest.fn().mockReturnThis(),
      query: {
        eventGroups: {
          findFirst: jest.fn(),
        },
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EventGroupsService,
        { provide: DATABASE_CONNECTION, useValue: mockDb },
      ],
    }).compile();

    service = module.get<EventGroupsService>(EventGroupsService);
  });

  describe('findAll()', () => {
    it('returns empty data and correct pagination when no groups exist', async () => {
      // Main groups query returns []
      // Count query returns 0
      // Bulk platform/markets queries are skipped when groupIds is empty
      mockDb.select
        .mockReturnValueOnce(makeSelectChain([]))   // groups query
        .mockReturnValueOnce(makeSelectChain([{ totalCount: 0 }])); // count query

      const result = await service.findAll({
        limit: 10,
        offset: 0,
        sort: 'createdAt',
        order: 'desc',
      });

      expect(result.data).toEqual([]);
      expect(result.pagination.total).toBe(0);
      expect(result.pagination.hasMore).toBe(false);
    });

    it('handles group with no linked events (empty platforms and markets arrays)', async () => {
      const groupRow = {
        id: 'group-1',
        name: 'Test Group',
        description: null,
        category: 'Politics',
        slug: 'test-group',
        matchConfidence: '0.9500',
        isManualMatch: false,
        metadata: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        eventCount: 0,
        totalVolumeAgg: '0',
        totalLiquidityAgg: '0',
        endDate: null,
        icon: null,
      };

      mockDb.select
        .mockReturnValueOnce(makeSelectChain([groupRow]))       // groups query
        .mockReturnValueOnce(makeSelectChain([{ totalCount: 1 }])) // count query
        .mockReturnValueOnce(makeSelectChain([]))               // platform counts (bulk)
        .mockReturnValueOnce(makeSelectChain([]));              // markets (bulk)

      const result = await service.findAll({
        limit: 10,
        offset: 0,
        sort: 'createdAt',
        order: 'desc',
      });

      const group = result.data[0];
      // Critical: must be empty arrays, not [null] from json_agg without NULL filter
      expect(group.platforms).toEqual([]);
      expect(group.markets).toEqual([]);
      expect(group.marketCount).toBe(0);
      expect(group.eventCount).toBe(0);
    });

    it('correctly assigns markets and platforms to their respective groups', async () => {
      const group1Row = {
        id: 'group-1',
        name: 'Group 1',
        description: null,
        category: null,
        slug: null,
        matchConfidence: null,
        isManualMatch: false,
        metadata: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        eventCount: 2,
        totalVolumeAgg: '1000',
        totalLiquidityAgg: '500',
        endDate: null,
        icon: null,
      };

      const group2Row = { ...group1Row, id: 'group-2', name: 'Group 2' };

      const platformCountRows = [
        { eventGroupId: 'group-1', platform: 'polymarket', count: 1 },
        { eventGroupId: 'group-1', platform: 'kalshi', count: 1 },
        { eventGroupId: 'group-2', platform: 'polymarket', count: 1 },
      ];

      const marketRows = [
        {
          eventGroupId: 'group-1',
          id: 'mkt-1',
          name: 'Market 1',
          platform: 'polymarket',
          totalVolume: '600.00',
          volume24h: '100.00',
          volume1w: '300.00',
          volume1m: '600.00',
          totalLiquidity: '300.00',
          icon: null,
          outcomes: ['Yes', 'No'],
          outcomePrices: [0.6, 0.4],
          yesBid: null,
          yesAsk: null,
          noBid: null,
          noAsk: null,
        },
        {
          eventGroupId: 'group-2',
          id: 'mkt-2',
          name: 'Market 2',
          platform: 'polymarket',
          totalVolume: '200.00',
          volume24h: '50.00',
          volume1w: '100.00',
          volume1m: '200.00',
          totalLiquidity: '100.00',
          icon: null,
          outcomes: ['Yes', 'No'],
          outcomePrices: [0.5, 0.5],
          yesBid: null,
          yesAsk: null,
          noBid: null,
          noAsk: null,
        },
      ];

      mockDb.select
        .mockReturnValueOnce(makeSelectChain([group1Row, group2Row]))
        .mockReturnValueOnce(makeSelectChain([{ totalCount: 2 }]))
        .mockReturnValueOnce(makeSelectChain(platformCountRows))
        .mockReturnValueOnce(makeSelectChain(marketRows));

      const result = await service.findAll({
        limit: 10,
        offset: 0,
        sort: 'createdAt',
        order: 'desc',
      });

      const g1 = result.data.find((g) => g.id === 'group-1')!;
      const g2 = result.data.find((g) => g.id === 'group-2')!;

      // Group 1 has 2 platforms, 1 market
      expect(g1.platforms).toHaveLength(2);
      expect(g1.markets).toHaveLength(1);
      expect(g1.markets[0].id).toBe('mkt-1');

      // Group 2 has 1 platform, 1 market — no cross-contamination
      expect(g2.platforms).toHaveLength(1);
      expect(g2.markets).toHaveLength(1);
      expect(g2.markets[0].id).toBe('mkt-2');
    });
  });

  describe('getCategories()', () => {
    it('returns visible categories ordered by sort_order', async () => {
      const categoryRows = [
        { name: 'Sports' },
        { name: 'Politics' },
        { name: 'Crypto' },
      ];
      mockDb.select.mockReturnValueOnce(makeSelectChain(categoryRows));

      const result = await service.getCategories();

      expect(result).toEqual(['Sports', 'Politics', 'Crypto']);
      expect(mockDb.select).toHaveBeenCalledTimes(1);
    });

    it('returns empty array when no visible categories exist', async () => {
      mockDb.select.mockReturnValueOnce(makeSelectChain([]));

      const result = await service.getCategories();

      expect(result).toEqual([]);
    });
  });

  describe('findOne()', () => {
    it('throws NotFoundException when group does not exist', async () => {
      mockDb.query.eventGroups.findFirst.mockResolvedValue(null);

      await expect(service.findOne('nonexistent-id')).rejects.toThrow(
        NotFoundException
      );
    });
  });
});

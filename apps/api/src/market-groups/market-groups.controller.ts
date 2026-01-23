import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiQuery, ApiParam } from '@nestjs/swagger';
import { MarketGroupsService, ListMarketGroupsInput } from './market-groups.service';

@ApiTags('market-groups')
@Controller('market-groups')
export class MarketGroupsController {
  constructor(private readonly marketGroupsService: MarketGroupsService) {}

  @Get()
  @ApiOperation({ summary: 'List all market groups with pagination' })
  @ApiQuery({
    name: 'category',
    required: false,
    type: String,
    description: 'Filter by category',
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    type: Number,
    example: 20,
    description: 'Number of results per page',
  })
  @ApiQuery({
    name: 'offset',
    required: false,
    type: Number,
    example: 0,
    description: 'Pagination offset',
  })
  @ApiQuery({
    name: 'sort',
    required: false,
    enum: ['createdAt', 'name'],
    description: 'Sort field',
  })
  @ApiQuery({
    name: 'order',
    required: false,
    enum: ['asc', 'desc'],
    description: 'Sort order',
  })
  @ApiResponse({ status: 200, description: 'Paginated list of market groups' })
  findAll(
    @Query('category') category?: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
    @Query('sort') sort?: string,
    @Query('order') order?: 'asc' | 'desc'
  ) {
    const query: ListMarketGroupsInput = {
      category,
      limit: limit ? parseInt(limit, 10) : 20,
      offset: offset ? parseInt(offset, 10) : 0,
      sort: sort || 'createdAt',
      order: order || 'desc',
    };

    return this.marketGroupsService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Get market group detail with all linked events and platform comparison',
  })
  @ApiParam({ name: 'id', description: 'MarketGroup UUID' })
  @ApiResponse({
    status: 200,
    description: 'Market group with events, contracts, and outcome comparison',
  })
  @ApiResponse({ status: 404, description: 'Market group not found' })
  findOne(@Param('id') id: string) {
    return this.marketGroupsService.findOne(id);
  }
}

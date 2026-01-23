import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiQuery, ApiParam } from '@nestjs/swagger';
import { SeriesService, ListSeriesInput } from './series.service';

@ApiTags('series')
@Controller('series')
export class SeriesController {
  constructor(private readonly seriesService: SeriesService) {}

  @Get()
  @ApiOperation({ summary: 'List all Kalshi series with pagination' })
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
    enum: ['createdAt', 'name', 'ticker'],
    description: 'Sort field',
  })
  @ApiQuery({
    name: 'order',
    required: false,
    enum: ['asc', 'desc'],
    description: 'Sort order',
  })
  @ApiResponse({ status: 200, description: 'Paginated list of series' })
  findAll(
    @Query('category') category?: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
    @Query('sort') sort?: string,
    @Query('order') order?: 'asc' | 'desc'
  ) {
    const query: ListSeriesInput = {
      category,
      limit: limit ? parseInt(limit, 10) : 20,
      offset: offset ? parseInt(offset, 10) : 0,
      sort: sort || 'createdAt',
      order: order || 'desc',
    };

    return this.seriesService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get series by ID with all events' })
  @ApiParam({ name: 'id', description: 'Series UUID' })
  @ApiResponse({ status: 200, description: 'Series with all events' })
  @ApiResponse({ status: 404, description: 'Series not found' })
  findOne(@Param('id') id: string) {
    return this.seriesService.findOne(id);
  }

  @Get('ticker/:ticker')
  @ApiOperation({ summary: 'Get series by ticker with all events and markets' })
  @ApiParam({ name: 'ticker', description: 'Kalshi series ticker' })
  @ApiResponse({ status: 200, description: 'Series with all events and contracts' })
  @ApiResponse({ status: 404, description: 'Series not found' })
  findByTicker(@Param('ticker') ticker: string) {
    return this.seriesService.findByTicker(ticker);
  }
}

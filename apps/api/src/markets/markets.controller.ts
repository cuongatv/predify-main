import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiQuery } from '@nestjs/swagger';
import { MarketsService } from './markets.service';
import { ListMarketsDto } from './dto/list-markets.dto';
import { MarketParamsDto } from './dto/market-params.dto';
import { MarketHistoryDto } from './dto/market-history.dto';

/**
 * Markets Controller
 *
 * Handles market-related endpoints. Markets contain outcome data directly:
 * - Polymarket: outcomes[], outcomePrices[], clobTokenIds[]
 * - Kalshi: yesBid, yesAsk, noBid, noAsk, yesSubTitle, noSubTitle
 *
 * NOTE: Price history is deferred and still uses legacy contracts/prices tables
 */
@ApiTags('markets')
@Controller('markets')
export class MarketsController {
  constructor(private readonly marketsService: MarketsService) {}

  @Get()
  @ApiOperation({
    summary: 'List all markets with pagination and filters',
    description:
      'Returns markets with outcome data stored directly on each market. ' +
      'Polymarket markets have outcomes/outcomePrices arrays, Kalshi markets have yes/no bid/ask prices.',
  })
  @ApiQuery({
    name: 'platform',
    required: false,
    enum: ['polymarket', 'kalshi'],
    description: 'Filter by platform',
  })
  @ApiQuery({
    name: 'category',
    required: false,
    type: String,
    description: 'Filter by event category',
  })
  @ApiQuery({
    name: 'status',
    required: false,
    enum: ['active', 'closed', 'resolved'],
    description: 'Filter by market status',
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    type: Number,
    example: 20,
    description: 'Number of results per page (default: 20)',
  })
  @ApiQuery({
    name: 'offset',
    required: false,
    type: Number,
    example: 0,
    description: 'Pagination offset (default: 0)',
  })
  @ApiQuery({
    name: 'sort',
    required: false,
    enum: ['volume', 'createdAt', 'endDate', 'name'],
    description: 'Sort field (default: createdAt)',
  })
  @ApiQuery({
    name: 'order',
    required: false,
    enum: ['asc', 'desc'],
    description: 'Sort order (default: desc)',
  })
  @ApiResponse({
    status: 200,
    description: 'Paginated list of markets with outcome data',
  })
  findAll(@Query() query: ListMarketsDto) {
    return this.marketsService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Get market details with outcome data',
    description:
      'Returns full market details including outcome data and event context. ' +
      'Outcome data is stored directly on the market, not as separate contracts.',
  })
  @ApiResponse({
    status: 200,
    description: 'Market details with outcomes and event context',
  })
  @ApiResponse({ status: 404, description: 'Market not found' })
  findOne(@Param() params: MarketParamsDto) {
    return this.marketsService.findOne(params.id);
  }

  @Get(':id/outcomes')
  @ApiOperation({
    summary: 'Get outcomes for a specific market',
    description:
      'Returns outcome data formatted by platform. ' +
      'Polymarket: array of outcomes with prices and token IDs. ' +
      'Kalshi: binary yes/no outcomes with bid/ask prices.',
  })
  @ApiResponse({
    status: 200,
    description: 'List of outcomes with prices',
  })
  @ApiResponse({ status: 404, description: 'Market not found' })
  getOutcomes(@Param() params: MarketParamsDto) {
    return this.marketsService.getOutcomes(params.id);
  }

  @Get(':id/history')
  @ApiOperation({
    summary: 'Get historical price data for charts',
    description:
      'Returns time-series price data for charting. ' +
      'NOTE: Price history implementation is deferred - currently uses legacy contracts/prices tables.',
  })
  @ApiQuery({
    name: 'contractId',
    required: false,
    type: String,
    description: 'Filter by specific contract ID (legacy - will be deprecated)',
  })
  @ApiQuery({
    name: 'startDate',
    required: false,
    type: Date,
    description: 'Start date for history range',
  })
  @ApiQuery({
    name: 'endDate',
    required: false,
    type: Date,
    description: 'End date for history range',
  })
  @ApiQuery({
    name: 'interval',
    required: false,
    enum: ['1h', '1d', '1w'],
    description: 'Aggregation interval (default: 1d)',
  })
  @ApiResponse({
    status: 200,
    description: 'Time-series price data',
  })
  @ApiResponse({ status: 404, description: 'Market not found' })
  getHistory(
    @Param() params: MarketParamsDto,
    @Query() query: MarketHistoryDto
  ) {
    return this.marketsService.getHistory(params.id, query);
  }
}

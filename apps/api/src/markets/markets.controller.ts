import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiQuery } from '@nestjs/swagger';
import { MarketsService } from './markets.service';
import { ListMarketsDto } from './dto/list-markets.dto';
import { MarketParamsDto } from './dto/market-params.dto';
import { MarketHistoryDto } from './dto/market-history.dto';

@ApiTags('markets')
@Controller('markets')
export class MarketsController {
  constructor(private readonly marketsService: MarketsService) {}

  @Get()
  @ApiOperation({ summary: 'List all markets with pagination and filters' })
  @ApiQuery({
    name: 'platform',
    required: false,
    enum: ['polymarket', 'kalshi'],
  })
  @ApiQuery({ name: 'category', required: false, type: String })
  @ApiQuery({
    name: 'status',
    required: false,
    enum: ['active', 'closed', 'resolved'],
  })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 20 })
  @ApiQuery({ name: 'offset', required: false, type: Number, example: 0 })
  @ApiQuery({
    name: 'sort',
    required: false,
    enum: ['volume', 'createdAt', 'endDate', 'name'],
  })
  @ApiQuery({ name: 'order', required: false, enum: ['asc', 'desc'] })
  @ApiResponse({ status: 200, description: 'Paginated list of markets' })
  findAll(@Query() query: ListMarketsDto) {
    return this.marketsService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get market details with all contracts' })
  @ApiResponse({ status: 200, description: 'Market details with contracts' })
  @ApiResponse({ status: 404, description: 'Market not found' })
  findOne(@Param() params: MarketParamsDto) {
    return this.marketsService.findOne(params.id);
  }

  @Get(':id/contracts')
  @ApiOperation({ summary: 'Get contracts for a specific market' })
  @ApiResponse({ status: 200, description: 'List of contracts' })
  @ApiResponse({ status: 404, description: 'Market not found' })
  getContracts(@Param() params: MarketParamsDto) {
    return this.marketsService.getContracts(params.id);
  }

  @Get(':id/history')
  @ApiOperation({ summary: 'Get historical price data for charts' })
  @ApiQuery({ name: 'contractId', required: false, type: String })
  @ApiQuery({ name: 'startDate', required: false, type: Date })
  @ApiQuery({ name: 'endDate', required: false, type: Date })
  @ApiQuery({ name: 'interval', required: false, enum: ['1h', '1d', '1w'] })
  @ApiResponse({ status: 200, description: 'Time-series price data' })
  @ApiResponse({ status: 404, description: 'Market not found' })
  getHistory(@Param() params: MarketParamsDto, @Query() query: MarketHistoryDto) {
    return this.marketsService.getHistory(params.id, query);
  }
}

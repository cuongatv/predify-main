import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiQuery, ApiParam } from '@nestjs/swagger';
import { EventsService, ListEventsInput } from './events.service';

/**
 * Events Controller
 *
 * Handles event-related endpoints. Events contain markets with outcome data:
 * - Polymarket: outcomes[], outcomePrices[], clobTokenIds[]
 * - Kalshi: yesBid, yesAsk, noBid, noAsk, yesSubTitle, noSubTitle
 */
@ApiTags('events')
@Controller('events')
export class EventsController {
  constructor(private readonly eventsService: EventsService) {}

  @Get()
  @ApiOperation({
    summary: 'List all events with pagination and filters',
    description: 'Returns events with aggregated market stats. Events can be linked to EventGroups for cross-platform comparison.',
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
    description: 'Filter by category',
  })
  @ApiQuery({
    name: 'status',
    required: false,
    enum: ['active', 'closed', 'resolved'],
    description: 'Filter by status',
  })
  @ApiQuery({
    name: 'hasEventGroup',
    required: false,
    type: Boolean,
    description: 'Filter by whether event is linked to an EventGroup',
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
    enum: ['createdAt', 'endDate', 'name'],
    description: 'Sort field',
  })
  @ApiQuery({
    name: 'order',
    required: false,
    enum: ['asc', 'desc'],
    description: 'Sort order',
  })
  @ApiResponse({ status: 200, description: 'Paginated list of events' })
  findAll(
    @Query('platform') platform?: 'polymarket' | 'kalshi',
    @Query('category') category?: string,
    @Query('status') status?: 'active' | 'closed' | 'resolved',
    @Query('hasEventGroup') hasEventGroup?: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
    @Query('sort') sort?: string,
    @Query('order') order?: 'asc' | 'desc'
  ) {
    const query: ListEventsInput = {
      platform,
      category,
      status,
      hasEventGroup:
        hasEventGroup === 'true' ? true : hasEventGroup === 'false' ? false : undefined,
      limit: limit ? parseInt(limit, 10) : 20,
      offset: offset ? parseInt(offset, 10) : 0,
      sort: sort || 'createdAt',
      order: order || 'desc',
    };

    return this.eventsService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Get event details with all markets',
    description: 'Returns event details with markets containing outcome data.',
  })
  @ApiParam({ name: 'id', description: 'Event UUID' })
  @ApiResponse({ status: 200, description: 'Event details with markets and outcome data' })
  @ApiResponse({ status: 404, description: 'Event not found' })
  findOne(@Param('id') id: string) {
    return this.eventsService.findOne(id);
  }

  @Get('platform/:platform/external/:externalId')
  @ApiOperation({
    summary: 'Get event by platform and external ID',
    description: 'Look up an event using its platform-specific identifier.',
  })
  @ApiParam({ name: 'platform', enum: ['polymarket', 'kalshi'] })
  @ApiParam({
    name: 'externalId',
    description: 'External event ID (Polymarket event ID or Kalshi event ticker)',
  })
  @ApiResponse({ status: 200, description: 'Event details' })
  @ApiResponse({ status: 404, description: 'Event not found' })
  findByExternalId(
    @Param('platform') platform: 'polymarket' | 'kalshi',
    @Param('externalId') externalId: string
  ) {
    return this.eventsService.findByExternalId(platform, externalId);
  }
}

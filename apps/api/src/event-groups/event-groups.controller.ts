import { Controller, Get, Param, Query } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiQuery,
  ApiParam,
} from '@nestjs/swagger';
import {
  EventGroupsService,
  ListEventGroupsInput,
} from './event-groups.service';

@ApiTags('event-groups')
@Controller('event-groups')
export class EventGroupsController {
  constructor(private readonly eventGroupsService: EventGroupsService) {}

  @Get()
  @ApiOperation({ summary: 'List all event groups with pagination' })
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
  @ApiResponse({ status: 200, description: 'Paginated list of event groups' })
  findAll(
    @Query('category') category?: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
    @Query('sort') sort?: string,
    @Query('order') order?: 'asc' | 'desc'
  ) {
    const query: ListEventGroupsInput = {
      category,
      limit: limit ? parseInt(limit, 10) : 20,
      offset: offset ? parseInt(offset, 10) : 0,
      sort: sort || 'createdAt',
      order: order || 'desc',
    };

    return this.eventGroupsService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({
    summary:
      'Get event group detail with all linked events and platform comparison',
  })
  @ApiParam({ name: 'id', description: 'EventGroup UUID' })
  @ApiResponse({
    status: 200,
    description: 'Event group with events, markets, and outcome comparison',
  })
  @ApiResponse({ status: 404, description: 'Event group not found' })
  findOne(@Param('id') id: string) {
    return this.eventGroupsService.findOne(id);
  }
}

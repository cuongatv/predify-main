import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiParam } from '@nestjs/swagger';
import { EventGroupsService } from './event-groups.service';
import { ListEventGroupsDto } from './dto/list-event-groups.dto';

@ApiTags('event-groups')
@Controller('event-groups')
export class EventGroupsController {
  constructor(private readonly eventGroupsService: EventGroupsService) {}

  @Get('categories')
  @ApiOperation({ summary: 'Get distinct event group categories' })
  @ApiResponse({ status: 200, description: 'List of category strings' })
  getCategories() {
    return this.eventGroupsService.getCategories();
  }

  @Get()
  @ApiOperation({ summary: 'List all event groups with pagination' })
  @ApiResponse({ status: 200, description: 'Paginated list of event groups' })
  findAll(@Query() query: ListEventGroupsDto) {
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

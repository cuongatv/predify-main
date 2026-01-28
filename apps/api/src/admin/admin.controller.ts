import {
  Controller,
  Post,
  Delete,
  Get,
  Body,
  Param,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { EventGroupsService } from '../event-groups/event-groups.service';
import { EventMatcherService } from '../integrations/event-matcher/event-matcher.service';
import { CreateEventGroupDto } from './dto/create-event-group.dto';
import { AddEventToGroupDto } from './dto/add-event-to-group.dto';
import { MergeGroupsDto } from './dto/merge-groups.dto';

@ApiTags('Admin')
@Controller('admin/event-groups')
export class AdminController {
  constructor(
    private readonly eventGroupsService: EventGroupsService,
    private readonly eventMatcherService: EventMatcherService
  ) {}

  @Post()
  @ApiOperation({ summary: 'Create a new event group manually' })
  @ApiResponse({ status: 201, description: 'Event group created' })
  async createEventGroup(@Body() dto: CreateEventGroupDto) {
    const groupId = await this.eventGroupsService.create({
      name: dto.name,
      description: dto.description,
      category: dto.category,
      isManualMatch: true,
    });

    return { id: groupId };
  }

  @Post(':id/events')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Add an event to an event group' })
  @ApiResponse({ status: 200, description: 'Event added to group' })
  async addEventToGroup(
    @Param('id') groupId: string,
    @Body() dto: AddEventToGroupDto
  ) {
    await this.eventGroupsService.linkEvent(groupId, dto.eventId);
    return { success: true };
  }

  @Delete(':id/events/:eventId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Remove an event from an event group' })
  @ApiResponse({ status: 200, description: 'Event removed from group' })
  async removeEventFromGroup(
    @Param('id') groupId: string,
    @Param('eventId') eventId: string
  ) {
    await this.eventGroupsService.unlinkEvent(eventId);
    return { success: true };
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete an event group' })
  @ApiResponse({ status: 200, description: 'Event group deleted' })
  async deleteEventGroup(@Param('id') groupId: string) {
    await this.eventGroupsService.delete(groupId);
    return { success: true };
  }

  @Post(':id/merge')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Merge another event group into this one' })
  @ApiResponse({ status: 200, description: 'Groups merged successfully' })
  async mergeGroups(
    @Param('id') targetGroupId: string,
    @Body() dto: MergeGroupsDto
  ) {
    await this.eventGroupsService.mergeGroups(targetGroupId, dto.sourceGroupId);
    return { success: true };
  }

  @Post('match/batch')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Run batch matching on all unlinked events' })
  @ApiResponse({ status: 200, description: 'Batch matching completed' })
  async runBatchMatching() {
    const result = await this.eventMatcherService.runBatchMatching();
    return result;
  }

  @Get('match/candidates/:eventId')
  @ApiOperation({ summary: 'Find match candidates for a specific event' })
  @ApiResponse({ status: 200, description: 'Match candidates found' })
  async findMatchCandidates(@Param('eventId') eventId: string) {
    const candidates =
      await this.eventMatcherService.findSimilarEvents(eventId);
    return {
      candidates: candidates.map((c) => ({
        eventId: c.event.id,
        platform: c.event.platform,
        name: c.event.name,
        similarity: c.similarity,
      })),
    };
  }
}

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
import { MarketGroupsService } from '../market-groups/market-groups.service';
import { EventMatcherService } from '../integrations/event-matcher/event-matcher.service';
import { CreateMarketGroupDto } from './dto/create-market-group.dto';
import { AddEventToGroupDto } from './dto/add-event-to-group.dto';

@ApiTags('Admin')
@Controller('admin/market-groups')
export class AdminController {
  constructor(
    private readonly marketGroupsService: MarketGroupsService,
    private readonly eventMatcherService: EventMatcherService
  ) {}

  @Post()
  @ApiOperation({ summary: 'Create a new market group manually' })
  @ApiResponse({ status: 201, description: 'Market group created' })
  async createMarketGroup(@Body() dto: CreateMarketGroupDto) {
    const groupId = await this.marketGroupsService.create({
      name: dto.name,
      description: dto.description,
      category: dto.category,
      isManualMatch: true,
    });

    return { id: groupId };
  }

  @Post(':id/events')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Add an event to a market group' })
  @ApiResponse({ status: 200, description: 'Event added to group' })
  async addEventToGroup(
    @Param('id') groupId: string,
    @Body() dto: AddEventToGroupDto
  ) {
    await this.marketGroupsService.linkEvent(groupId, dto.eventId);
    return { success: true };
  }

  @Delete(':id/events/:eventId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Remove an event from a market group' })
  @ApiResponse({ status: 200, description: 'Event removed from group' })
  async removeEventFromGroup(
    @Param('id') groupId: string,
    @Param('eventId') eventId: string
  ) {
    await this.marketGroupsService.unlinkEvent(eventId);
    return { success: true };
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete a market group' })
  @ApiResponse({ status: 200, description: 'Market group deleted' })
  async deleteMarketGroup(@Param('id') groupId: string) {
    await this.marketGroupsService.delete(groupId);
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
    const candidates = await this.eventMatcherService.findSimilarEvents(eventId);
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

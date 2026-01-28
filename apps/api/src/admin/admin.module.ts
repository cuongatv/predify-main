import { Module } from '@nestjs/common';
import { AdminController } from './admin.controller';
import { EventGroupsModule } from '../event-groups/event-groups.module';
import { IntegrationsModule } from '../integrations/integrations.module';

@Module({
  imports: [EventGroupsModule, IntegrationsModule],
  controllers: [AdminController],
})
export class AdminModule {}

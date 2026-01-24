import { Module } from '@nestjs/common';
import { AdminController } from './admin.controller';
import { MarketGroupsModule } from '../market-groups/market-groups.module';
import { IntegrationsModule } from '../integrations/integrations.module';

@Module({
  imports: [MarketGroupsModule, IntegrationsModule],
  controllers: [AdminController],
})
export class AdminModule {}

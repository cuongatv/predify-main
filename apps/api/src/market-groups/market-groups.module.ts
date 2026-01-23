import { Module } from '@nestjs/common';
import { MarketGroupsService } from './market-groups.service';
import { MarketGroupsController } from './market-groups.controller';

@Module({
  controllers: [MarketGroupsController],
  providers: [MarketGroupsService],
  exports: [MarketGroupsService],
})
export class MarketGroupsModule {}

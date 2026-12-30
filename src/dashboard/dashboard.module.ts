import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ObraItem } from '../obras/obra-item.entity';
import { Obra } from '../obras/obra.entity';
import { DashboardController } from './dashboard.controller';
import { DashboardService } from './dashboard.service';

@Module({
  imports: [TypeOrmModule.forFeature([Obra, ObraItem])],
  controllers: [DashboardController],
  providers: [DashboardService],
})
export class DashboardModule {}

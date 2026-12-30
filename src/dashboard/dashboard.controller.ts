import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { DashboardQueryDto } from './dashboard.dto';
import { DashboardService } from './dashboard.service';

@ApiTags('Dashboard')
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  /** Orçado e aprovado por mês, esquadrias mais orçadas e orçamentos sem resposta. */
  @Get()
  obter(@Query() { meses, completo }: DashboardQueryDto) {
    return this.dashboard.obter(meses ?? 12, completo === 'true');
  }
}

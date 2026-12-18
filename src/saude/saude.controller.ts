import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { DataSource } from 'typeorm';
import { Publica } from '../auth/auth.decorators';

@ApiTags('Sistema')
@Publica()
@Controller('saude')
export class SaudeController {
  constructor(private readonly dataSource: DataSource) {}

  @Get()
  @ApiOperation({ summary: 'Estado da API e do banco (rota pública)' })
  async verificar() {
    try {
      await this.dataSource.query('SELECT 1');
    } catch {
      throw new ServiceUnavailableException('Banco de dados indisponível');
    }
    return { status: 'ok', banco: this.dataSource.options.type };
  }
}

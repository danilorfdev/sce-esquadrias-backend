import { Body, Controller, Get, Patch } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { UpdateParametrosDto } from './dto/update-parametros.dto';
import { ParametrosService } from './parametros.service';

@ApiTags('Parâmetros')
@Controller('parametros')
export class ParametrosController {
  constructor(private readonly parametros: ParametrosService) {}

  @Get()
  obter() {
    return this.parametros.obter();
  }

  @Patch()
  atualizar(@Body() dto: UpdateParametrosDto) {
    return this.parametros.atualizar(dto);
  }
}

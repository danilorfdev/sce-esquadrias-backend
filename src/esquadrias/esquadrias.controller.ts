import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiQuery, ApiTags } from '@nestjs/swagger';
import { CreateEsquadriaDto } from './dto/create-esquadria.dto';
import { DuplicarEsquadriaDto } from './dto/duplicar-esquadria.dto';
import { UpdateEsquadriaDto } from './dto/update-esquadria.dto';
import { EsquadriasService } from './esquadrias.service';

@ApiTags('Esquadrias')
@Controller('esquadrias')
export class EsquadriasController {
  constructor(private readonly esquadrias: EsquadriasService) {}

  @Get()
  @ApiQuery({
    name: 'busca',
    required: false,
    description: 'Parte do código ou da descrição',
  })
  @ApiQuery({ name: 'serie', required: false })
  listar(@Query('busca') busca?: string, @Query('serie') serie?: string) {
    return this.esquadrias.listar({ busca, serie });
  }

  @Get('series')
  series() {
    return this.esquadrias.series();
  }

  @Get(':id')
  buscar(@Param('id', ParseIntPipe) id: number) {
    return this.esquadrias.buscar(id);
  }

  @Post()
  criar(@Body() dto: CreateEsquadriaDto) {
    return this.esquadrias.criar(dto);
  }

  @Post(':id/duplicar')
  duplicar(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: DuplicarEsquadriaDto,
  ) {
    return this.esquadrias.duplicar(id, dto);
  }

  @Patch(':id')
  atualizar(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateEsquadriaDto,
  ) {
    return this.esquadrias.atualizar(id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  remover(@Param('id', ParseIntPipe) id: number) {
    return this.esquadrias.remover(id);
  }
}

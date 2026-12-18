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
import { CreateMaterialDto } from './dto/create-material.dto';
import { UpdateMaterialDto } from './dto/update-material.dto';
import { MateriaisService } from './materiais.service';

@ApiTags('Materiais')
@Controller('materiais')
export class MateriaisController {
  constructor(private readonly materiais: MateriaisService) {}

  @Get()
  @ApiQuery({
    name: 'grupo',
    required: false,
    description: '01 perfil, 02 acessório, 03 vidro/chapa',
  })
  @ApiQuery({
    name: 'busca',
    required: false,
    description: 'Parte do código ou da descrição',
  })
  @ApiQuery({
    name: 'ativos',
    required: false,
    description: 'true = só os ativos',
  })
  @ApiQuery({
    name: 'limite',
    required: false,
    description: 'Máximo de linhas',
  })
  listar(
    @Query('grupo') grupo?: string,
    @Query('busca') busca?: string,
    @Query('ativos') ativos?: string,
    @Query('limite') limite?: string,
  ) {
    const max = Number(limite);
    return this.materiais.listar({
      grupo,
      busca,
      ativos: ativos === 'true',
      limite: Number.isInteger(max) && max > 0 ? Math.min(max, 500) : undefined,
    });
  }

  @Get(':id')
  buscar(@Param('id', ParseIntPipe) id: number) {
    return this.materiais.buscar(id);
  }

  @Post()
  criar(@Body() dto: CreateMaterialDto) {
    return this.materiais.criar(dto);
  }

  @Patch(':id')
  atualizar(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateMaterialDto,
  ) {
    return this.materiais.atualizar(id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  remover(@Param('id', ParseIntPipe) id: number) {
    return this.materiais.remover(id);
  }
}

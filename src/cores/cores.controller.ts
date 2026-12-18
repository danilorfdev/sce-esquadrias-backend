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
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CoresService } from './cores.service';
import { CreateCorDto } from './dto/create-cor.dto';
import { UpdateCorDto } from './dto/update-cor.dto';

@ApiTags('Cores')
@Controller('cores')
export class CoresController {
  constructor(private readonly cores: CoresService) {}

  @Get()
  listar() {
    return this.cores.listar();
  }

  @Get(':id')
  buscar(@Param('id', ParseIntPipe) id: number) {
    return this.cores.buscar(id);
  }

  @Post()
  criar(@Body() dto: CreateCorDto) {
    return this.cores.criar(dto);
  }

  @Patch(':id')
  atualizar(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateCorDto) {
    return this.cores.atualizar(id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  remover(@Param('id', ParseIntPipe) id: number) {
    return this.cores.remover(id);
  }
}

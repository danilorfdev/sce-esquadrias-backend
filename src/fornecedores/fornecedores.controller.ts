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
import { FornecedoresService } from './fornecedores.service';
import { CreateFornecedorDto } from './dto/create-fornecedor.dto';
import { UpdateFornecedorDto } from './dto/update-fornecedor.dto';

@ApiTags('Fornecedores')
@Controller('fornecedores')
export class FornecedoresController {
  constructor(private readonly fornecedores: FornecedoresService) {}

  @Get()
  @ApiQuery({
    name: 'busca',
    required: false,
    description: 'Parte do nome, da razão social ou do CPF/CNPJ',
  })
  listar(@Query('busca') busca?: string) {
    return this.fornecedores.listar(busca);
  }

  @Get(':id')
  buscar(@Param('id', ParseIntPipe) id: number) {
    return this.fornecedores.buscar(id);
  }

  @Post()
  criar(@Body() dto: CreateFornecedorDto) {
    return this.fornecedores.criar(dto);
  }

  @Patch(':id')
  atualizar(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateFornecedorDto,
  ) {
    return this.fornecedores.atualizar(id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  remover(@Param('id', ParseIntPipe) id: number) {
    return this.fornecedores.remover(id);
  }
}

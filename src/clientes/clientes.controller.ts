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
import { ClientesService } from './clientes.service';
import { CreateClienteDto } from './dto/create-cliente.dto';
import { UpdateClienteDto } from './dto/update-cliente.dto';

@ApiTags('Clientes')
@Controller('clientes')
export class ClientesController {
  constructor(private readonly clientes: ClientesService) {}

  @Get()
  @ApiQuery({
    name: 'busca',
    required: false,
    description: 'Parte do nome, da razão social ou do CPF/CNPJ',
  })
  listar(@Query('busca') busca?: string) {
    return this.clientes.listar(busca);
  }

  @Get(':id')
  buscar(@Param('id', ParseIntPipe) id: number) {
    return this.clientes.buscar(id);
  }

  @Post()
  criar(@Body() dto: CreateClienteDto) {
    return this.clientes.criar(dto);
  }

  @Patch(':id')
  atualizar(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateClienteDto,
  ) {
    return this.clientes.atualizar(id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  remover(@Param('id', ParseIntPipe) id: number) {
    return this.clientes.remover(id);
  }
}

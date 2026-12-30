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
  Put,
  Query,
} from '@nestjs/common';
import { ApiQuery, ApiTags } from '@nestjs/swagger';
import { CalculoService } from '../calculo/calculo.service';
import { FormarPrecoDto } from '../calculo/dto/formar-preco.dto';
import {
  CreateItemDto,
  CreateObraDto,
  DuplicarObraDto,
  UpdateItemDto,
  UpdateObraDto,
} from './dto/obra.dto';
import { ComposicaoItemDto } from './dto/composicao.dto';
import { SituacaoDto } from './dto/situacao.dto';
import { ObrasService } from './obras.service';
import { SituacaoService } from './situacao.service';

@ApiTags('Obras')
@Controller('obras')
export class ObrasController {
  constructor(
    private readonly obras: ObrasService,
    private readonly calculo: CalculoService,
    private readonly situacao: SituacaoService,
  ) {}

  @Get()
  @ApiQuery({
    name: 'busca',
    required: false,
    description: 'Número, nome da obra ou cliente',
  })
  listar(@Query('busca') busca?: string) {
    return this.obras.listar(busca);
  }

  @Get(':id')
  buscar(@Param('id', ParseIntPipe) id: number) {
    return this.obras.buscar(id);
  }

  /** Cortes, vidros, acessorios, pesos e custo direto de cada item e da obra. */
  @Get(':id/calculo')
  @ApiQuery({
    name: 'contramarco',
    required: false,
    description: 'false = sem as linhas de contramarco',
  })
  @ApiQuery({
    name: 'barrasEspeciais',
    required: false,
    description:
      'Peso mínimo (kg) para simular barras especiais (de/até/intervalo dos parâmetros)',
  })
  calcular(
    @Param('id', ParseIntPipe) id: number,
    @Query('contramarco') contramarco?: string,
    @Query('barrasEspeciais') barrasEspeciais?: string,
  ) {
    return this.calculo.calcular(id, {
      contramarco: contramarco !== 'false',
      pesoBarrasEspeciais: Number(barrasEspeciais) || undefined,
    });
  }

  /** Preco de venda com a ultima formacao guardada na obra. */
  @Get(':id/preco')
  precoGuardado(
    @Param('id', ParseIntPipe) id: number,
    @Query('contramarco') contramarco?: string,
  ) {
    return this.calculo.preco(id, undefined, {
      contramarco: contramarco !== 'false',
    });
  }

  /** Forma o preco com o metodo escolhido e guarda a escolha na obra. */
  @Post(':id/preco')
  @HttpCode(200)
  formarPreco(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: FormarPrecoDto,
    @Query('contramarco') contramarco?: string,
  ) {
    return this.calculo.preco(id, dto, {
      contramarco: contramarco !== 'false',
    });
  }

  @Post()
  criar(@Body() dto: CreateObraDto) {
    return this.obras.criar(dto);
  }

  @Post(':id/duplicar')
  duplicar(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: DuplicarObraDto,
  ) {
    return this.obras.duplicar(id, dto);
  }

  @Patch(':id')
  atualizar(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateObraDto) {
    return this.obras.atualizar(id, dto);
  }

  /** Marca o orcamento como enviado, aprovado, recusado ou de volta em elaboracao. */
  @Put(':id/situacao')
  mudarSituacao(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SituacaoDto,
  ) {
    return this.situacao.mudar(id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  remover(@Param('id', ParseIntPipe) id: number) {
    return this.obras.remover(id);
  }

  @Post(':id/itens')
  criarItem(@Param('id', ParseIntPipe) id: number, @Body() dto: CreateItemDto) {
    return this.obras.criarItem(id, dto);
  }

  @Patch(':id/itens/:itemId')
  atualizarItem(
    @Param('id', ParseIntPipe) id: number,
    @Param('itemId', ParseIntPipe) itemId: number,
    @Body() dto: UpdateItemDto,
  ) {
    return this.obras.atualizarItem(id, itemId, dto);
  }

  @Delete(':id/itens/:itemId')
  @HttpCode(204)
  removerItem(
    @Param('id', ParseIntPipe) id: number,
    @Param('itemId', ParseIntPipe) itemId: number,
  ) {
    return this.obras.removerItem(id, itemId);
  }

  /** Composicao de todos os itens (relatorio de composicao da obra). */
  @Get(':id/composicao')
  composicaoDaObra(@Param('id', ParseIntPipe) id: number) {
    return this.obras.composicaoDaObra(id);
  }

  /** Composicao propria do item (COMPOBRA do SCE antigo). */
  @Get(':id/itens/:itemId/composicao')
  composicao(
    @Param('id', ParseIntPipe) id: number,
    @Param('itemId', ParseIntPipe) itemId: number,
  ) {
    return this.obras.composicaoDoItem(id, itemId);
  }

  @Put(':id/itens/:itemId/composicao')
  alterarComposicao(
    @Param('id', ParseIntPipe) id: number,
    @Param('itemId', ParseIntPipe) itemId: number,
    @Body() dto: ComposicaoItemDto,
  ) {
    return this.obras.alterarComposicao(id, itemId, dto);
  }

  /** Descarta os ajustes do item e copia de novo a composicao do modelo. */
  @Post(':id/itens/:itemId/recompor')
  recompor(
    @Param('id', ParseIntPipe) id: number,
    @Param('itemId', ParseIntPipe) itemId: number,
  ) {
    return this.obras.recompor(id, itemId);
  }
}

import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ILike, Repository } from 'typeorm';
import { Cliente } from '../clientes/cliente.entity';
import { Cor } from '../cores/cor.entity';
import { Esquadria } from '../esquadrias/esquadria.entity';
import { EsquadriaComponente } from '../esquadrias/esquadria-componente.entity';
import { EsquadriasService } from '../esquadrias/esquadrias.service';
import type { ComponenteBase as ComponenteBaseCampos } from '../esquadrias/componente-base';
import { Material } from '../materiais/material.entity';
import { ParametrosService } from '../parametros/parametros.service';
import {
  CreateItemDto,
  CreateObraDto,
  DuplicarObraDto,
  UpdateItemDto,
  UpdateObraDto,
} from './dto/obra.dto';
import { ComposicaoItemDto } from './dto/composicao.dto';
import { ObraCor } from './obra-cor.entity';
import {
  ObraItemComponente,
  OrigemComponente,
} from './obra-item-componente.entity';
import { AUXILIARES, ObraItem } from './obra-item.entity';
import { Obra } from './obra.entity';

export type ResumoObra = Omit<Obra, 'itens' | 'cores'> & { totalItens: number };

/** Item como a API devolve: com os avisos de tolerancia do modelo (nao bloqueiam). */
export type ItemComAvisos = ObraItem & { avisos: string[] };

const CAMPOS_OBRA = [
  'nome',
  'clienteId',
  'nomeCliente',
  'aosCuidados',
  'endereco',
  'telefone',
  'data',
  'valorKgSolido',
  'valorKgTubular',
  'valorKgVentilado',
  'acrescimoPeso',
  'fornecedor',
  'observacoes',
] as const;

const CAMPOS_ITEM = [
  'tipo',
  'esquadriaId',
  'contramarcoId',
  'quantidade',
  'largura',
  'altura',
  ...AUXILIARES,
  'm',
  'n',
  'o',
  'p',
  'q',
  'r',
  'corCodigo',
  'vidroId',
  'localizacao',
  'maoObraFabricacao',
  'maoObraInstalacao',
  'valorAcessorio',
  'calcula',
  'observacao',
] as const;

/** Avisos de tolerancia do SCE antigo: avisa, nao bloqueia. */
export function avisosDeTolerancia(
  item: ObraItem,
  esquadria: Esquadria | null,
): string[] {
  if (!esquadria) return [];
  const avisos: string[] = [];
  const fora = (
    valor: number,
    min: number | null,
    max: number | null,
    nome: string,
  ) => {
    if (min !== null && valor < min)
      avisos.push(`A ${nome} informada está ABAIXO da permitida (${min} mm)`);
    if (max !== null && valor > max)
      avisos.push(`A ${nome} informada está ACIMA da permitida (${max} mm)`);
  };
  fora(item.largura, esquadria.larguraMin, esquadria.larguraMax, 'largura');
  fora(item.altura, esquadria.alturaMin, esquadria.alturaMax, 'altura');
  return avisos;
}

@Injectable()
export class ObrasService {
  constructor(
    @InjectRepository(Obra) private readonly repositorio: Repository<Obra>,
    @InjectRepository(ObraItem) private readonly itens: Repository<ObraItem>,
    @InjectRepository(Esquadria)
    private readonly esquadrias: Repository<Esquadria>,
    @InjectRepository(Material)
    private readonly materiais: Repository<Material>,
    @InjectRepository(Cor) private readonly cores: Repository<Cor>,
    @InjectRepository(Cliente) private readonly clientes: Repository<Cliente>,
    @InjectRepository(ObraItemComponente)
    private readonly composicao: Repository<ObraItemComponente>,
    @InjectRepository(EsquadriaComponente)
    private readonly linhasModelo: Repository<EsquadriaComponente>,
    private readonly esquadriasService: EsquadriasService,
    private readonly parametros: ParametrosService,
  ) {}

  async listar(busca?: string): Promise<ResumoObra[]> {
    const termo = busca?.trim();
    const obras = await this.repositorio.find({
      where: termo
        ? [
            { numero: ILike(`%${termo}%`) },
            { nome: ILike(`%${termo}%`) },
            { nomeCliente: ILike(`%${termo}%`) },
          ]
        : {},
      relations: { cliente: true },
      order: { criadoEm: 'DESC', id: 'DESC' },
    });
    const contagem = await this.itens
      .createQueryBuilder('i')
      .select('i.obraId', 'id')
      .addSelect('COUNT(*)', 'total')
      .groupBy('i.obraId')
      .getRawMany<{ id: number; total: string | number }>();
    const porId = new Map(contagem.map((c) => [Number(c.id), Number(c.total)]));
    return obras.map((o) => ({ ...o, totalItens: porId.get(o.id) ?? 0 }));
  }

  async buscar(id: number): Promise<Obra & { itens: ItemComAvisos[] }> {
    const obra = await this.repositorio.findOne({
      where: { id },
      relations: {
        cliente: true,
        cores: true,
        itens: { esquadria: true, contramarco: true, vidro: { chapa: true } },
      },
      order: { itens: { numero: 'ASC' } },
    });
    if (!obra) throw new NotFoundException(`Obra ${id} não encontrada`);
    return {
      ...obra,
      itens: obra.itens.map((i) => ({
        ...i,
        avisos: avisosDeTolerancia(i, i.esquadria),
      })),
    };
  }

  async criar(dto: CreateObraDto): Promise<Obra> {
    const numero = dto.numero || (await this.proximoNumero());
    if (await this.repositorio.existsBy({ numero })) {
      throw new ConflictException(
        'Este Número já existe. Favor informar outro.',
      );
    }
    await this.validarObra(dto);
    const p = await this.parametros.obter();
    const obra = this.repositorio.create({
      numero,
      nome: dto.nome,
      clienteId: dto.clienteId ?? null,
      nomeCliente: dto.nomeCliente ?? null,
      aosCuidados: dto.aosCuidados ?? null,
      endereco: dto.endereco ?? null,
      telefone: dto.telefone ?? null,
      data: dto.data ?? new Date().toISOString().slice(0, 10),
      valorKgSolido: dto.valorKgSolido ?? p.valorKgSolido,
      valorKgTubular: dto.valorKgTubular ?? p.valorKgTubular,
      valorKgVentilado: dto.valorKgVentilado ?? p.valorKgVentilado,
      acrescimoPeso: dto.acrescimoPeso ?? p.acrescimoPeso,
      fornecedor: dto.fornecedor ?? 1,
      observacoes: dto.observacoes?.trim() || null,
      cores: this.montarCores(dto.cores ?? []),
      itens: [],
    });
    const salva = await this.repositorio.save(obra);
    return this.buscar(salva.id);
  }

  async atualizar(id: number, dto: UpdateObraDto): Promise<Obra> {
    const obra = await this.repositorio.findOne({
      where: { id },
      relations: { cores: true },
    });
    if (!obra) throw new NotFoundException(`Obra ${id} não encontrada`);
    await this.validarObra(dto);
    for (const campo of CAMPOS_OBRA) {
      if (dto[campo] !== undefined)
        Object.assign(obra, { [campo]: dto[campo] });
    }
    if (dto.cores) obra.cores = this.montarCores(dto.cores);
    await this.repositorio.save(obra);
    return this.buscar(id);
  }

  async remover(id: number): Promise<void> {
    const obra = await this.repositorio.findOneBy({ id });
    if (!obra) throw new NotFoundException(`Obra ${id} não encontrada`);
    await this.repositorio.remove(obra);
  }

  /** "Duplicação de Obras" do SCE antigo: copia a obra com os itens e as cores. */
  async duplicar(id: number, dto: DuplicarObraDto): Promise<Obra> {
    const origem = await this.buscar(id);
    const linhas = await this.composicao.find({
      where: { item: { obra: { id } } },
      relations: { item: true },
    });
    const numero = dto.numero || (await this.proximoNumero());
    if (await this.repositorio.existsBy({ numero })) {
      throw new ConflictException('O número informado já existe');
    }
    const copia = this.repositorio.create({
      ...Object.fromEntries(CAMPOS_OBRA.map((c) => [c, origem[c]])),
      precoMetodo: origem.precoMetodo,
      precoValor: origem.precoValor,
      precoValorAcessorios: origem.precoValorAcessorios,
      precoArredondarAcessorios: origem.precoArredondarAcessorios,
      precoArredondarValor: origem.precoArredondarValor,
      numero,
      nome: dto.nome || origem.nome,
      data: new Date().toISOString().slice(0, 10),
      cores: origem.cores.map((c) =>
        Object.assign(new ObraCor(), {
          corCodigo: c.corCodigo,
          valorKg: c.valorKg,
        }),
      ),
      itens: origem.itens.map((i) =>
        Object.assign(
          new ObraItem(),
          Object.fromEntries(CAMPOS_ITEM.map((c) => [c, i[c]])),
          {
            numero: i.numero,
            componentes: linhas
              .filter((l) => l.item.id === i.id)
              .map((l) => this.novaLinha(l, l.origem)),
          },
        ),
      ),
    });
    const salva = await this.repositorio.save(copia);
    return this.buscar(salva.id);
  }

  async criarItem(obraId: number, dto: CreateItemDto): Promise<ItemComAvisos> {
    const obra = await this.repositorio.findOneBy({ id: obraId });
    if (!obra) throw new NotFoundException(`Obra ${obraId} não encontrada`);
    const esquadria = await this.validarItem(dto);
    const ultimo = await this.itens.findOne({
      where: { obra: { id: obraId } },
      order: { numero: 'DESC' },
    });
    const item = this.itens.create({
      ...this.camposItem(dto),
      obra,
      numero: (ultimo?.numero ?? 0) + 10,
      // Constantes vazias nascem com as do modelo, como no SCE antigo.
      o: dto.o ?? esquadria.o,
      p: dto.p ?? esquadria.p,
      q: dto.q ?? esquadria.q,
      r: dto.r ?? esquadria.r,
      // Composicao copiada do modelo e do contramarco (COMPOBRA do SCE antigo).
      componentes: [
        ...(await this.copiarDoModelo(esquadria.id, 'E')),
        ...(dto.contramarcoId
          ? await this.copiarDoModelo(dto.contramarcoId, 'C')
          : []),
      ],
    });
    const salvo = await this.itens.save(item);
    return this.buscarItem(obraId, salvo.id);
  }

  async atualizarItem(
    obraId: number,
    itemId: number,
    dto: UpdateItemDto,
  ): Promise<ItemComAvisos> {
    const item = await this.itens.findOne({
      where: { id: itemId, obra: { id: obraId } },
      relations: { componentes: true },
    });
    if (!item) throw new NotFoundException('Obra/Item inexistentes.');
    const junto = { ...item, ...this.camposItem(dto) } as CreateItemDto;
    await this.validarItem(junto);
    // Trocou a esquadria ou o contramarco: a composicao daquela parte volta a ser a do modelo novo.
    const trocar = async (
      origem: OrigemComponente,
      antes: number | null,
      depois: number | null | undefined,
    ) => {
      if (depois === undefined || (depois ?? null) === antes) return;
      item.componentes = [
        ...item.componentes.filter((c) => c.origem !== origem),
        ...(depois ? await this.copiarDoModelo(depois, origem) : []),
      ];
    };
    await trocar('E', item.esquadriaId, dto.esquadriaId);
    await trocar('C', item.contramarcoId, dto.contramarcoId);
    Object.assign(item, this.camposItem(dto));
    await this.itens.save(item);
    return this.buscarItem(obraId, itemId);
  }

  /** Composicao de todos os itens da obra (relatorio de composicao). */
  async composicaoDaObra(obraId: number): Promise<ObraItemComponente[]> {
    if (!(await this.repositorio.existsBy({ id: obraId })))
      throw new NotFoundException(`Obra ${obraId} não encontrada`);
    return this.composicao.find({
      where: { item: { obra: { id: obraId } } },
      relations: { material: true, item: true },
      order: {
        item: { numero: 'ASC' },
        origem: 'DESC',
        classe: 'ASC',
        ordem: 'ASC',
      },
    });
  }

  /** Composicao do item, na ordem: esquadria, depois contramarco; classe e ordem. */
  async composicaoDoItem(
    obraId: number,
    itemId: number,
  ): Promise<ObraItemComponente[]> {
    await this.buscarItem(obraId, itemId);
    return this.composicao.find({
      where: { item: { id: itemId } },
      relations: { material: true },
      order: { origem: 'DESC', classe: 'ASC', ordem: 'ASC' },
    });
  }

  /** Ajuste da composicao so neste item (o modelo nao muda). */
  async alterarComposicao(
    obraId: number,
    itemId: number,
    dto: ComposicaoItemDto,
  ): Promise<ObraItemComponente[]> {
    const item = await this.itens.findOne({
      where: { id: itemId, obra: { id: obraId } },
      relations: { componentes: true },
    });
    if (!item) throw new NotFoundException('Obra/Item inexistentes.');
    if (!item.contramarcoId && dto.componentes.some((c) => c.origem === 'C')) {
      throw new BadRequestException(
        'Este item não tem contramarco: informe só linhas da esquadria',
      );
    }
    const novas: ObraItemComponente[] = [];
    for (const origem of ['E', 'C'] as const) {
      const conferidas = await this.esquadriasService.validarComponentes(
        dto.componentes.filter((c) => c.origem === origem),
      );
      novas.push(...conferidas.map((c) => this.novaLinha(c, origem)));
    }
    item.componentes = novas;
    await this.itens.save(item);
    return this.composicaoDoItem(obraId, itemId);
  }

  /** Volta a composicao do item para a do modelo (e do contramarco) atual. */
  async recompor(
    obraId: number,
    itemId: number,
  ): Promise<ObraItemComponente[]> {
    const item = await this.itens.findOne({
      where: { id: itemId, obra: { id: obraId } },
      relations: { componentes: true },
    });
    if (!item) throw new NotFoundException('Obra/Item inexistentes.');
    item.componentes = [
      ...(await this.copiarDoModelo(item.esquadriaId, 'E')),
      ...(item.contramarcoId
        ? await this.copiarDoModelo(item.contramarcoId, 'C')
        : []),
    ];
    await this.itens.save(item);
    return this.composicaoDoItem(obraId, itemId);
  }

  private async copiarDoModelo(
    esquadriaId: number,
    origem: OrigemComponente,
  ): Promise<ObraItemComponente[]> {
    const linhas = await this.linhasModelo.find({
      where: { esquadria: { id: esquadriaId } },
      order: { classe: 'ASC', ordem: 'ASC' },
    });
    return linhas.map((l) => this.novaLinha(l, origem));
  }

  private novaLinha(
    l: Omit<ComponenteBaseCampos, 'material'>,
    origem: OrigemComponente,
  ): ObraItemComponente {
    return Object.assign(new ObraItemComponente(), {
      origem,
      classe: l.classe,
      ordem: l.ordem,
      materialId: l.materialId,
      materialCodigoAntigo: l.materialCodigoAntigo,
      quantidade: l.quantidade,
      uso: l.uso,
      formula: l.formula,
      uso2: l.uso2,
      formula2: l.formula2,
      angulo: l.angulo,
      posicao: l.posicao,
      condicao: l.condicao,
      observacao: l.observacao,
    });
  }

  async removerItem(obraId: number, itemId: number): Promise<void> {
    const item = await this.itens.findOne({
      where: { id: itemId, obra: { id: obraId } },
    });
    if (!item) throw new NotFoundException('Não existe este item nesta obra.');
    await this.itens.remove(item);
  }

  private async buscarItem(
    obraId: number,
    itemId: number,
  ): Promise<ItemComAvisos> {
    const item = await this.itens.findOne({
      where: { id: itemId, obra: { id: obraId } },
      relations: { esquadria: true, contramarco: true, vidro: { chapa: true } },
    });
    if (!item) throw new NotFoundException('Obra/Item inexistentes.');
    return Object.assign(item, {
      avisos: avisosDeTolerancia(item, item.esquadria),
    });
  }

  /** So os campos enviados (undefined fica de fora). */
  private camposItem(dto: UpdateItemDto): Partial<ObraItem> {
    return Object.fromEntries(
      CAMPOS_ITEM.filter((c) => dto[c] !== undefined).map((c) => [c, dto[c]]),
    );
  }

  private async validarObra(dto: UpdateObraDto): Promise<void> {
    if (
      dto.clienteId &&
      !(await this.clientes.existsBy({ id: dto.clienteId }))
    ) {
      throw new BadRequestException('Cliente não encontrado');
    }
    const codigos = (dto.cores ?? []).map((c) => c.corCodigo);
    if (new Set(codigos).size !== codigos.length) {
      throw new BadRequestException(
        'A mesma cor foi informada mais de uma vez',
      );
    }
  }

  private async validarItem(dto: CreateItemDto): Promise<Esquadria> {
    const esquadria = await this.esquadrias.findOneBy({ id: dto.esquadriaId });
    if (!esquadria)
      throw new BadRequestException('Este código de esquadria não existe.');
    if (
      dto.contramarcoId &&
      !(await this.esquadrias.existsBy({ id: dto.contramarcoId }))
    ) {
      throw new BadRequestException(
        'O Código do Contramarco informado não existe',
      );
    }
    if (
      dto.corCodigo &&
      !(await this.cores.existsBy({ codigo: dto.corCodigo }))
    ) {
      throw new BadRequestException(
        `A cor ${dto.corCodigo} não existe no cadastro de cores`,
      );
    }
    if (dto.vidroId) {
      const vidro = await this.materiais.findOneBy({ id: dto.vidroId });
      if (!vidro || vidro.grupo !== '03')
        throw new BadRequestException('Este código de chapa não existe.');
    }
    return esquadria;
  }

  private montarCores(
    lista: { corCodigo: string; valorKg: number }[],
  ): ObraCor[] {
    return lista.map((c) => Object.assign(new ObraCor(), c));
  }

  /** 0001/26, 0002/26... por ano. */
  private async proximoNumero(): Promise<string> {
    const ano = new Date().getFullYear().toString().slice(-2);
    const doAno = await this.repositorio.find({
      select: { numero: true },
      where: { numero: ILike(`%/${ano}`) },
    });
    const maior = Math.max(
      0,
      ...doAno.map((o) => Number(o.numero.split('/')[0]) || 0),
    );
    return `${String(maior + 1).padStart(4, '0')}/${ano}`;
  }
}

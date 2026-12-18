import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ILike, In, Repository } from 'typeorm';
import { Material } from '../materiais/material.entity';
import {
  GRUPOS_DA_CLASSE,
  NOME_CLASSE,
  USOS,
  erroNaExpressao,
} from './classes';
import { ComponenteDto, CreateEsquadriaDto } from './dto/create-esquadria.dto';
import { DuplicarEsquadriaDto } from './dto/duplicar-esquadria.dto';
import { UpdateEsquadriaDto } from './dto/update-esquadria.dto';
import { ComponenteBase } from './componente-base';
import { EsquadriaComponente } from './esquadria-componente.entity';
import { Esquadria } from './esquadria.entity';

/** Campos de uma linha de composicao ja conferida. */
export type CamposComponente = Omit<ComponenteBase, 'material'>;

export interface FiltroEsquadrias {
  /** Parte do codigo ou da descricao. */
  busca?: string;
  serie?: string;
}

/** Linha da lista: o cabecalho e quantas linhas de componente o modelo tem. */
export type ResumoEsquadria = Omit<Esquadria, 'componentes'> & {
  totalComponentes: number;
};

const CAMPOS_CABECALHO = [
  'descricao',
  'serie',
  'elevacao',
  'o',
  'p',
  'q',
  'r',
  'larguraMin',
  'larguraMax',
  'alturaMin',
  'alturaMax',
  'ipiPercentual',
  'ativo',
  'observacoes',
] as const;

@Injectable()
export class EsquadriasService {
  constructor(
    @InjectRepository(Esquadria)
    private readonly repositorio: Repository<Esquadria>,
    @InjectRepository(EsquadriaComponente)
    private readonly componentes: Repository<EsquadriaComponente>,
    @InjectRepository(Material)
    private readonly materiais: Repository<Material>,
  ) {}

  async listar(filtro: FiltroEsquadrias = {}): Promise<ResumoEsquadria[]> {
    const termo = filtro.busca?.trim();
    const serie = filtro.serie?.trim().toUpperCase();
    const base = serie ? { serie } : {};
    const esquadrias = await this.repositorio.find({
      where: termo
        ? [
            { ...base, codigo: ILike(`%${termo}%`) },
            { ...base, descricao: ILike(`%${termo}%`) },
          ]
        : base,
      order: { codigo: 'ASC' },
    });
    const contagem = await this.componentes
      .createQueryBuilder('c')
      .select('c.esquadriaId', 'id')
      .addSelect('COUNT(*)', 'total')
      .groupBy('c.esquadriaId')
      .getRawMany<{ id: number; total: string | number }>();
    const porId = new Map(contagem.map((c) => [Number(c.id), Number(c.total)]));
    return esquadrias.map((e) => ({
      ...e,
      totalComponentes: porId.get(e.id) ?? 0,
    }));
  }

  /** Series ja usadas, para o filtro e as sugestoes do formulario. */
  async series(): Promise<string[]> {
    const linhas = await this.repositorio
      .createQueryBuilder('e')
      .select('DISTINCT e.serie', 'serie')
      .orderBy('serie', 'ASC')
      .getRawMany<{ serie: string }>();
    return linhas.map((l) => l.serie);
  }

  async buscar(id: number): Promise<Esquadria> {
    const esquadria = await this.repositorio.findOne({
      where: { id },
      relations: {
        componentes: {
          material: { perfil: true, acessorio: true, chapa: true },
        },
      },
      order: { componentes: { classe: 'ASC', ordem: 'ASC' } },
    });
    if (!esquadria)
      throw new NotFoundException(`Esquadria ${id} não encontrada`);
    return esquadria;
  }

  async criar(dto: CreateEsquadriaDto): Promise<Esquadria> {
    this.validarCabecalho(dto);
    if (await this.repositorio.existsBy({ codigo: dto.codigo })) {
      throw new ConflictException(
        `Já existe uma esquadria com o código ${dto.codigo}`,
      );
    }
    const esquadria = this.repositorio.create({
      codigo: dto.codigo,
      ...this.cabecalho(dto),
      componentes: await this.montarComponentes(dto.componentes ?? []),
    });
    const salva = await this.repositorio.save(esquadria);
    return this.buscar(salva.id);
  }

  async atualizar(id: number, dto: UpdateEsquadriaDto): Promise<Esquadria> {
    const esquadria = await this.buscar(id);
    for (const campo of CAMPOS_CABECALHO) {
      if (dto[campo] !== undefined)
        Object.assign(esquadria, { [campo]: dto[campo] });
    }
    this.validarCabecalho(esquadria);
    if (dto.componentes)
      esquadria.componentes = await this.montarComponentes(dto.componentes);
    await this.repositorio.save(esquadria);
    return this.buscar(id);
  }

  async duplicar(id: number, dto: DuplicarEsquadriaDto): Promise<Esquadria> {
    const origem = await this.buscar(id);
    if (await this.repositorio.existsBy({ codigo: dto.codigo })) {
      throw new ConflictException(
        'O código informado para nova esquadria já existe no cadastro',
      );
    }
    const copia = this.repositorio.create({
      ...Object.fromEntries(CAMPOS_CABECALHO.map((c) => [c, origem[c]])),
      codigo: dto.codigo,
      descricao: dto.descricao || origem.descricao,
      componentes: origem.componentes.map((c) =>
        this.componentes.create({ ...c, id: undefined, esquadria: undefined }),
      ),
    });
    const salva = await this.repositorio.save(copia);
    return this.buscar(salva.id);
  }

  async remover(id: number): Promise<void> {
    await this.repositorio.remove(await this.buscar(id));
  }

  private cabecalho(dto: CreateEsquadriaDto): Partial<Esquadria> {
    return {
      descricao: dto.descricao,
      serie: dto.serie,
      elevacao: dto.elevacao ?? null,
      o: dto.o ?? null,
      p: dto.p ?? null,
      q: dto.q ?? null,
      r: dto.r ?? null,
      larguraMin: dto.larguraMin ?? null,
      larguraMax: dto.larguraMax ?? null,
      alturaMin: dto.alturaMin ?? null,
      alturaMax: dto.alturaMax ?? null,
      ipiPercentual: dto.ipiPercentual ?? 0,
      ativo: dto.ativo ?? true,
      observacoes: dto.observacoes?.trim() || null,
    };
  }

  private validarCabecalho(e: {
    larguraMin?: number | null;
    larguraMax?: number | null;
    alturaMin?: number | null;
    alturaMax?: number | null;
    o?: string | null;
    p?: string | null;
    q?: string | null;
    r?: string | null;
  }): void {
    if (
      e.larguraMin != null &&
      e.larguraMax != null &&
      e.larguraMax < e.larguraMin
    ) {
      throw new BadRequestException(
        'A Largura Máxima é Inferior a Largura Mínima',
      );
    }
    if (
      e.alturaMin != null &&
      e.alturaMax != null &&
      e.alturaMax < e.alturaMin
    ) {
      throw new BadRequestException(
        'A Altura Máxima é Inferior a Altura Mínima',
      );
    }
    for (const c of ['o', 'p', 'q', 'r'] as const) {
      const erro = erroNaExpressao(e[c]);
      if (erro)
        throw new BadRequestException(`Constante ${c.toUpperCase()}: ${erro}`);
    }
  }

  /**
   * Regras de cada linha, as mesmas da tela de esquadrias do SCE antigo:
   * material da classe certa, formulas so com variaveis e operadores aceitos, angulo no perfil
   * e, nos acessorios, quantidade ou formula (nao as duas).
   */
  private async montarComponentes(
    lista: ComponenteDto[],
  ): Promise<EsquadriaComponente[]> {
    return (await this.validarComponentes(lista)).map((c) =>
      this.componentes.create(c),
    );
  }

  /**
   * Confere as linhas de composicao (material da classe, expressoes, uso, angulo) e numera a
   * ordem dentro de cada classe. Usada pelo modelo e pela composicao propria do item da obra.
   */
  async validarComponentes(
    lista: ComponenteDto[],
  ): Promise<CamposComponente[]> {
    const ids = [
      ...new Set(
        lista.map((c) => c.materialId).filter((id): id is number => !!id),
      ),
    ];
    const materiais = ids.length
      ? await this.materiais.findBy({ id: In(ids) })
      : [];
    const porId = new Map(materiais.map((m) => [m.id, m]));
    const ordem = new Map<string, number>();

    return lista.map((c, indice) => {
      const material = c.materialId ? porId.get(c.materialId) : undefined;
      const quem = `Linha ${indice + 1} (${NOME_CLASSE[c.classe]}${material ? `, ${material.codigo}` : ''})`;
      const falhar = (msg: string): never => {
        throw new BadRequestException(`${quem}: ${msg}`);
      };

      if (c.materialId && !material) falhar('material não encontrado');
      if (!material && !c.materialCodigoAntigo)
        falhar('Favor informar o código do material');
      if (material && !GRUPOS_DA_CLASSE[c.classe].includes(material.grupo)) {
        falhar('Este material informado não pertence a esta classe');
      }
      for (const [campo, nome] of [
        ['quantidade', 'quantidade'],
        ['formula', 'fórmula'],
        ['formula2', 'fórmula 2'],
      ] as const) {
        const erro = erroNaExpressao(c[campo]);
        if (erro) falhar(`${nome}: ${erro}`);
      }
      for (const campo of ['uso', 'uso2'] as const) {
        if (c[campo] && !USOS.includes(c[campo])) {
          falhar(`Uso incorreto. Use apenas: ${USOS.join(', ')}`);
        }
      }
      const perfil = material?.grupo === '01';
      if (perfil && !c.angulo) falhar('informe o ângulo de corte do perfil');
      if (
        !perfil &&
        ['AM', 'AI', 'CM'].includes(c.classe) &&
        c.quantidade &&
        c.formula
      ) {
        falhar('Favor preencher somente a Quantidade ou a Fórmula');
      }
      if (!c.quantidade && !c.formula) falhar('informe a quantidade');

      const posicao = (ordem.get(c.classe) ?? 0) + 1;
      ordem.set(c.classe, posicao);
      return {
        classe: c.classe,
        ordem: posicao,
        materialId: material?.id ?? null,
        materialCodigoAntigo: material
          ? null
          : (c.materialCodigoAntigo ?? null),
        quantidade: c.quantidade ?? null,
        uso: c.uso ?? null,
        formula: c.formula ?? null,
        uso2: c.uso2 ?? null,
        formula2: c.formula2 ?? null,
        angulo: c.angulo ?? null,
        posicao: c.posicao ?? null,
        condicao: c.condicao ?? null,
        observacao: c.observacao ?? null,
      };
    });
  }
}

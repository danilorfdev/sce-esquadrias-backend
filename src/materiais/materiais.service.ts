import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, FindOptionsWhere, ILike, In, Repository } from 'typeorm';
import { Cliente } from '../clientes/cliente.entity';
import { EsquadriaComponente } from '../esquadrias/esquadria-componente.entity';
import { ObraItemComponente } from '../obras/obra-item-componente.entity';
import {
  AcessorioDto,
  ChapaDto,
  CreateMaterialDto,
  EquivalenciaDto,
  FornecedorMaterialDto,
  PerfilDto,
} from './dto/create-material.dto';
import { UpdateMaterialDto } from './dto/update-material.dto';
import { DETALHE_DO_GRUPO, GRUPOS_MATERIAL, NOME_GRUPO } from './grupos';
import type { CampoDetalhe, GrupoMaterial } from './grupos';
import { MaterialAcessorio } from './material-acessorio.entity';
import { MaterialChapa } from './material-chapa.entity';
import { MaterialEquivalencia } from './material-equivalencia.entity';
import { MaterialFornecedor } from './material-fornecedor.entity';
import { MaterialPerfil } from './material-perfil.entity';
import { Material } from './material.entity';

export interface FiltroMateriais {
  grupo?: string;
  /** Parte do codigo ou da descricao. */
  busca?: string;
  /** true = so os ativos. */
  ativos?: boolean;
  /** Maximo de linhas (busca do formulario de esquadrias). */
  limite?: number;
}

const DETALHES = { perfil: true, acessorio: true, chapa: true } as const;

@Injectable()
export class MateriaisService {
  constructor(
    @InjectRepository(Material)
    private readonly repositorio: Repository<Material>,
    @InjectRepository(Cliente)
    private readonly clientes: Repository<Cliente>,
    private readonly dataSource: DataSource,
  ) {}

  listar(filtro: FiltroMateriais = {}): Promise<Material[]> {
    if (
      filtro.grupo &&
      !GRUPOS_MATERIAL.includes(filtro.grupo as GrupoMaterial)
    ) {
      throw new BadRequestException('Grupo: 01, 02 ou 03');
    }
    const base: FindOptionsWhere<Material> = {
      ...(filtro.grupo ? { grupo: filtro.grupo as GrupoMaterial } : {}),
      ...(filtro.ativos ? { ativo: true } : {}),
    };
    const termo = filtro.busca?.trim();
    const where = termo
      ? [
          { ...base, codigo: ILike(`%${termo}%`) },
          { ...base, descricao: ILike(`%${termo}%`) },
        ]
      : base;
    return this.repositorio.find({
      where,
      relations: DETALHES,
      order: { grupo: 'ASC', codigo: 'ASC' },
      ...(filtro.limite ? { take: filtro.limite } : {}),
    });
  }

  async buscar(id: number): Promise<Material> {
    const material = await this.repositorio.findOne({
      where: { id },
      relations: {
        ...DETALHES,
        fornecedores: { fornecedor: true },
        equivalencias: true,
      },
      order: {
        fornecedores: { prioridade: 'ASC' },
        equivalencias: { fabricante: 'ASC' },
      },
    });
    if (!material) throw new NotFoundException(`Material ${id} não encontrado`);
    return material;
  }

  /** `codigoAntigo` vem so da importacao do SCE antigo (src/importacao). */
  async criar(
    dto: CreateMaterialDto,
    codigoAntigo?: string,
  ): Promise<Material> {
    this.exigirSoDetalheDoGrupo(dto.grupo, dto, true);
    if (
      await this.repositorio.existsBy({ grupo: dto.grupo, codigo: dto.codigo })
    ) {
      throw new ConflictException(
        `Já existe ${NOME_GRUPO[dto.grupo].toLowerCase()} com o código ${dto.codigo}`,
      );
    }

    const material = this.repositorio.create({
      grupo: dto.grupo,
      codigo: dto.codigo,
      descricao: dto.descricao,
      codigoAntigo: codigoAntigo ?? null,
      unidade: dto.unidade || null,
      valorNatural: dto.valorNatural ?? 0,
      ipiPercentual: dto.ipiPercentual ?? 0,
      ativo: dto.ativo ?? true,
      observacoes: dto.observacoes?.trim() || null,
      perfil: dto.perfil
        ? this.montarPerfil(new MaterialPerfil(), dto.perfil)
        : null,
      acessorio: dto.acessorio
        ? this.montarAcessorio(new MaterialAcessorio(), dto.acessorio)
        : null,
      chapa: dto.chapa
        ? this.montarChapa(new MaterialChapa(), dto.chapa)
        : null,
      fornecedores: await this.montarFornecedores(dto.fornecedores ?? []),
      equivalencias: this.montarEquivalencias(dto.equivalencias ?? []),
    });
    const salvo = await this.repositorio.save(material);
    return this.buscar(salvo.id);
  }

  async atualizar(id: number, dto: UpdateMaterialDto): Promise<Material> {
    const material = await this.buscar(id);
    this.exigirSoDetalheDoGrupo(material.grupo, dto, false);

    if (dto.descricao !== undefined) material.descricao = dto.descricao;
    if (dto.unidade !== undefined) material.unidade = dto.unidade || null;
    if (dto.valorNatural !== undefined)
      material.valorNatural = dto.valorNatural;
    if (dto.ipiPercentual !== undefined)
      material.ipiPercentual = dto.ipiPercentual;
    if (dto.ativo !== undefined) material.ativo = dto.ativo;
    if (dto.observacoes !== undefined)
      material.observacoes = dto.observacoes?.trim() || null;

    if (dto.perfil)
      material.perfil = this.montarPerfil(
        material.perfil ?? new MaterialPerfil(),
        dto.perfil,
      );
    if (dto.acessorio) {
      material.acessorio = this.montarAcessorio(
        material.acessorio ?? new MaterialAcessorio(),
        dto.acessorio,
      );
    }
    if (dto.chapa)
      material.chapa = this.montarChapa(
        material.chapa ?? new MaterialChapa(),
        dto.chapa,
      );
    // Listas enviadas substituem as gravadas; as que sairam sao apagadas (orphanedRowAction).
    if (dto.fornecedores)
      material.fornecedores = await this.montarFornecedores(dto.fornecedores);
    if (dto.equivalencias)
      material.equivalencias = this.montarEquivalencias(dto.equivalencias);

    await this.repositorio.save(material);
    return this.buscar(id);
  }

  /** Apaga o material e o detalhe do grupo. Material usado em modelo de esquadria nao sai, como no SCE antigo. */
  async remover(id: number): Promise<void> {
    const material = await this.buscar(id);
    const emUso = await this.dataSource
      .getRepository(EsquadriaComponente)
      .countBy({ materialId: id });
    if (emUso) {
      throw new ConflictException(
        `Exclusão não permitida. Este código faz parte de esquadrias (${emUso} linha${emUso > 1 ? 's' : ''}). Desative o material.`,
      );
    }
    const emObras = await this.dataSource
      .getRepository(ObraItemComponente)
      .countBy({ materialId: id });
    if (emObras) {
      throw new ConflictException(
        `Exclusão não permitida. Este código faz parte de obras (${emObras} linha${emObras > 1 ? 's' : ''}). Desative o material.`,
      );
    }
    // Guarda os ids antes: o remove() limpa os ids das entidades que apaga em cascata.
    const detalhes = [
      [MaterialPerfil, material.perfil?.id],
      [MaterialAcessorio, material.acessorio?.id],
      [MaterialChapa, material.chapa?.id],
    ] as const;
    await this.dataSource.transaction(async (m) => {
      await m.remove(material);
      for (const [entidade, idDetalhe] of detalhes) {
        if (idDetalhe) await m.delete(entidade, { id: idDetalhe });
      }
    });
  }

  /** Cada grupo tem um detalhe proprio: ele e obrigatorio na criacao e os dos outros grupos nao podem vir. */
  private exigirSoDetalheDoGrupo(
    grupo: GrupoMaterial,
    dto: Partial<Record<CampoDetalhe, unknown>>,
    criando: boolean,
  ): void {
    const esperado = DETALHE_DO_GRUPO[grupo];
    for (const campo of Object.values(DETALHE_DO_GRUPO)) {
      if (
        campo !== esperado &&
        dto[campo] !== undefined &&
        dto[campo] !== null
      ) {
        throw new BadRequestException(
          `${NOME_GRUPO[grupo]} (grupo ${grupo}) não aceita dados de "${campo}"`,
        );
      }
    }
    if (criando && !dto[esperado]) {
      throw new BadRequestException(
        `Informe os dados de "${esperado}" do grupo ${grupo}`,
      );
    }
  }

  private montarPerfil(perfil: MaterialPerfil, dto: PerfilDto): MaterialPerfil {
    if (dto.tipoSecao === 'P' && !(dto.valorMetro && dto.valorMetro > 0)) {
      throw new BadRequestException(
        'Perfil vendido por metro (seção P): informe o valor do metro',
      );
    }
    return Object.assign(perfil, {
      comprimentoBarraMm: dto.comprimentoBarraMm,
      pesoMetroKg: dto.pesoMetroKg,
      tipoSecao: dto.tipoSecao,
      beneficiavel: dto.beneficiavel ?? true,
      valorAnodizado: dto.valorAnodizado ?? 0,
      valorPintado: dto.valorPintado ?? 0,
      valorMetro: dto.valorMetro ?? 0,
    });
  }

  private montarAcessorio(
    acessorio: MaterialAcessorio,
    dto: AcessorioDto,
  ): MaterialAcessorio {
    return Object.assign(acessorio, {
      embalagem: dto.embalagem || null,
      // Como no SCE antigo: embalagem zerada vira 1, para o custo nao dividir por zero.
      qtdEmbalagem:
        dto.qtdEmbalagem && dto.qtdEmbalagem > 0 ? dto.qtdEmbalagem : 1,
      medidaEmMm: dto.medidaEmMm ?? false,
    });
  }

  private montarChapa(chapa: MaterialChapa, dto: ChapaDto): MaterialChapa {
    return Object.assign(chapa, {
      larguraMm: dto.larguraMm,
      alturaMm: dto.alturaMm,
      espessuraMm: dto.espessuraMm,
      valorM2: dto.valorM2,
      arredondamentoCm: dto.arredondamentoCm,
      rotaciona: dto.rotaciona ?? false,
    });
  }

  private async montarFornecedores(
    lista: FornecedorMaterialDto[],
  ): Promise<MaterialFornecedor[]> {
    const ids = lista.map((f) => f.fornecedorId);
    if (new Set(ids).size !== ids.length) {
      throw new BadRequestException(
        'O mesmo fornecedor foi informado mais de uma vez',
      );
    }
    if (ids.length) {
      const validos = await this.clientes.findBy({
        id: In(ids),
        fornecedor: true,
      });
      const faltando = ids.filter((id) => !validos.some((c) => c.id === id));
      if (faltando.length) {
        throw new BadRequestException(
          `Fornecedor(es) inexistente(s) ou sem a marcação de fornecedor: ${faltando.join(', ')}`,
        );
      }
    }
    return lista.map((f, indice) =>
      Object.assign(new MaterialFornecedor(), {
        fornecedorId: f.fornecedorId,
        codigoNoFornecedor: f.codigoNoFornecedor?.trim() || null,
        prioridade: indice + 1,
      }),
    );
  }

  private montarEquivalencias(
    lista: EquivalenciaDto[],
  ): MaterialEquivalencia[] {
    const fabricantes = lista.map((e) => e.fabricante);
    if (new Set(fabricantes).size !== fabricantes.length) {
      throw new BadRequestException(
        'Informe cada fabricante uma vez só nas equivalências',
      );
    }
    return lista.map((e) =>
      Object.assign(new MaterialEquivalencia(), {
        fabricante: e.fabricante,
        codigo: e.codigo,
        pesoMetroKg: e.pesoMetroKg ?? null,
      }),
    );
  }
}

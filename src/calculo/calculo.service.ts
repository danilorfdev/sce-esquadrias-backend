import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { Cor } from '../cores/cor.entity';
import { ComponenteBase } from '../esquadrias/componente-base';
import { ObraItemComponente } from '../obras/obra-item-componente.entity';
import { Esquadria } from '../esquadrias/esquadria.entity';
import { Material } from '../materiais/material.entity';
import { ObraItem } from '../obras/obra-item.entity';
import { Obra } from '../obras/obra.entity';
import { avisosDeTolerancia } from '../obras/obras.service';
import { Parametros } from '../parametros/parametros.entity';
import { ParametrosService } from '../parametros/parametros.service';
import {
  arredondarQuantidade,
  avaliarNumero,
  condicaoVerdadeira,
  parentesesSemFechar,
  valorConstante,
  Variaveis,
} from './avaliador';
import {
  aproveitar,
  brutoVazio,
  CortePerfil,
  GrupoAproveitamento,
  simularBarrasEspeciais,
} from './aproveitamento';
import { FormarPrecoDto } from './dto/formar-preco.dto';
import {
  ConfigPreco,
  erroConfigPreco,
  formarPreco,
  MetodoPreco,
  ResultadoPreco,
} from './preco';

export type CategoriaPeso =
  | 'solidoNatural'
  | 'solidoBeneficiado'
  | 'tubularNatural'
  | 'tubularBeneficiado'
  | 'ventilado';

export type Pesos = Record<CategoriaPeso, number> & { total: number };

export interface Valores {
  /** Peso de cada categoria x R$/kg da obra (+ IPI de compra). */
  aluminio: number;
  /** Anodizacao/pintura: peso beneficiado x valor/kg da cor. */
  beneficiamento: number;
  acessorios: number;
  /** Acessorio extra informado no item (valor agregado). */
  acessorioExtra: number;
  vidros: number;
  maoObraFabricacao: number;
  maoObraInstalacao: number;
  /** Custo direto (sem lucro, impostos de venda e aproveitamento de barras). */
  total: number;
}

interface RefMaterial {
  id: number;
  codigo: string;
  descricao: string;
}

export interface Corte {
  item: number;
  tipo: string | null;
  classe: string;
  material: RefMaterial;
  cor: string;
  /** Medida da formula + desconto da serra do angulo (mm). */
  medida: number;
  angulo: string | null;
  quantidade: number;
  pesoKg: number;
  categoria: CategoriaPeso;
  /** Variavel usada na formula (L, H, A...) e posicao/observacao da linha: para a folha de corte. */
  uso: string | null;
  posicao: string | null;
  observacao: string | null;
}

export interface PecaVidro {
  item: number;
  tipo: string | null;
  material: RefMaterial;
  largura: number;
  altura: number;
  quantidade: number;
  m2: number;
  valor: number;
  espessuraMm: number | null;
  uso: string | null;
  uso2: string | null;
}

export interface ItemAcessorio {
  item: number;
  tipo: string | null;
  classe: string;
  material: RefMaterial;
  unidade: string | null;
  quantidade: number;
  /** Quantidade por embalagem do material. */
  porEmbalagem: number;
  embalagens: number;
  valor: number;
  /** R$ por unidade, sem IPI. */
  valorUnitario: number;
  ipiPercentual: number;
}

export interface ResultadoItem {
  itemId: number;
  numero: number;
  tipo: string | null;
  esquadria: string;
  descricao: string;
  quantidade: number;
  largura: number;
  altura: number;
  calcula: boolean;
  cortes: Corte[];
  vidros: PecaVidro[];
  acessorios: ItemAcessorio[];
  pesos: Pesos;
  valores: Valores;
  /** Peso das barras que este item abriu no aproveitamento (com as perdas). */
  pesosBrutos: Pesos;
  /** Perfis vendidos por metro (tipo P): metros de barra x valor do metro. */
  valorPorMetro: number;
  /** Linhas que nao entraram no calculo e por que. */
  erros: string[];
  avisos: string[];
}

export interface ResultadoObra {
  obra: { id: number; numero: string; nome: string; cliente: string | null };
  itens: ResultadoItem[];
  /** Lista de corte: cortes iguais (material, cor, medida, angulo) somados. */
  listaCorte: (Omit<
    Corte,
    'item' | 'tipo' | 'classe' | 'uso' | 'posicao' | 'observacao'
  > & { itens: string[] })[];
  vidros: (Omit<PecaVidro, 'item' | 'tipo' | 'uso' | 'uso2'> & {
    itens: string[];
  })[];
  acessorios: (Omit<ItemAcessorio, 'item' | 'tipo' | 'classe'> & {
    itens: string[];
  })[];
  pesos: Pesos;
  valores: Valores;
  aproveitamento: Aproveitamento;
  totalErros: number;
  avisos: string[];
}

/** Aproveitamento de barras da obra (APRALUM/SOBRAS/ORICORTE do SCE antigo). */
export interface Aproveitamento {
  pesosBrutos: Pesos;
  pesoSobras: number;
  /** % de perda da obra: (bruto - liquido) / bruto. */
  perda: number;
  barras: number;
  /** Aluminio e anodizacao/pintura pelo peso bruto (como o resumo do calculo do SCE antigo). */
  valorAluminioBruto: number;
  valorBeneficiamentoBruto: number;
  valorPorMetro: number;
  /** Valor da sucata das sobras (R$/kg dos parametros). */
  valorSucata: number;
  grupos: GrupoAproveitamento[];
  /** So quando pedido: comprimentos especiais para perfis pesados. */
  barrasEspeciais: ReturnType<typeof simularBarrasEspeciais>;
}

export interface OpcoesCalculo {
  /** Calcula as linhas do modelo de contramarco do item (padrao sim). */
  contramarco?: boolean;
  /** Simula barras especiais para perfis com peso liquido a partir deste valor (kg). */
  pesoBarrasEspeciais?: number;
}

const NATURAL = 'NATURAL';
const CORINGA = '9999999999999999';
const CORINGA_ANTIGO = '039999999999999999';

const r2 = (n: number) => Math.round(n * 100) / 100;
const r3 = (n: number) => Math.round(n * 1000) / 1000;
const pesosVazios = (): Pesos => ({
  solidoNatural: 0,
  solidoBeneficiado: 0,
  tubularNatural: 0,
  tubularBeneficiado: 0,
  ventilado: 0,
  total: 0,
});
const valoresVazios = (): Valores => ({
  aluminio: 0,
  beneficiamento: 0,
  acessorios: 0,
  acessorioExtra: 0,
  vidros: 0,
  maoObraFabricacao: 0,
  maoObraInstalacao: 0,
  total: 0,
});
const ref = (m: Material): RefMaterial => ({
  id: m.id,
  codigo: m.codigo,
  descricao: m.descricao,
});
const ehCoringa = (m: Material) =>
  m.codigo === CORINGA || m.codigoAntigo === CORINGA_ANTIGO;

/**
 * Calculo da obra, seguindo as rotinas do SCE antigo:
 * COMPOBRA.C02 (cortes dos perfis), C09 (vidro/chapa) e C08 (acessorios).
 * Aproveitamento de barras: ARQCORT.C01 (aproveitamento.ts). Preco de venda: CAPRVEND.C01 (preco.ts).
 */
@Injectable()
export class CalculoService {
  constructor(
    @InjectRepository(Obra) private readonly obras: Repository<Obra>,
    @InjectRepository(Cor) private readonly cores: Repository<Cor>,
    @InjectRepository(Esquadria)
    private readonly esquadrias: Repository<Esquadria>,
    @InjectRepository(ObraItemComponente)
    private readonly composicao: Repository<ObraItemComponente>,
    private readonly parametros: ParametrosService,
  ) {}

  async calcular(
    obraId: number,
    opcoes: OpcoesCalculo = {},
  ): Promise<ResultadoObra> {
    // Obra e itens numa consulta; os modelos (com linhas e materiais) em outra, uma vez cada.
    // Juntar tudo numa consulta so multiplica as linhas e deixa o calculo lento.
    const obra = await this.obras.findOne({
      where: { id: obraId },
      relations: {
        cliente: true,
        cores: true,
        itens: { vidro: { chapa: true } },
      },
      order: { itens: { numero: 'ASC' } },
    });
    if (!obra) throw new NotFoundException(`Obra ${obraId} não encontrada`);
    const ids = [
      ...new Set(
        obra.itens
          .flatMap((i) => [i.esquadriaId, i.contramarcoId ?? 0])
          .filter(Boolean),
      ),
    ];
    const modelos = new Map(
      (ids.length
        ? await this.esquadrias.find({
            where: { id: In(ids) },
            relations: {
              componentes: {
                material: { perfil: true, acessorio: true, chapa: true },
              },
            },
            order: { componentes: { classe: 'ASC', ordem: 'ASC' } },
          })
        : []
      ).map((e) => [e.id, e]),
    );
    // Composicao propria de cada item, numa consulta so.
    const linhasDaObra = await this.composicao.find({
      where: { item: { obra: { id: obraId } } },
      relations: {
        item: true,
        material: { perfil: true, acessorio: true, chapa: true },
      },
      order: { classe: 'ASC', ordem: 'ASC' },
    });
    const porItem = new Map<number, ObraItemComponente[]>();
    for (const l of linhasDaObra) {
      porItem.set(l.item.id, [...(porItem.get(l.item.id) ?? []), l]);
    }
    for (const item of obra.itens) {
      item.componentes = porItem.get(item.id) ?? [];
      item.esquadria = modelos.get(item.esquadriaId) as Esquadria;
      item.contramarco = item.contramarcoId
        ? (modelos.get(item.contramarcoId) ?? null)
        : null;
    }
    const p = await this.parametros.obter();
    const cores = new Map((await this.cores.find()).map((c) => [c.codigo, c]));
    const valorKgCor = (codigo: string): number =>
      obra.cores.find((c) => c.corCodigo === codigo)?.valorKg ??
      cores.get(codigo)?.valorKg ??
      0;

    const avisos: string[] = [];
    const perfis: CortePerfil[] = [];
    const itens = obra.itens.map((item) =>
      this.calcularItem(
        obra,
        item,
        p,
        cores,
        valorKgCor,
        opcoes.contramarco ?? true,
        perfis,
      ),
    );

    // Aproveitamento de barras: peso bruto por item e, com ele, a mao de obra sobre o bruto.
    const opcoesAprov = {
      descontoBarra: Number(p.descontoBarra) || 0,
      acrescimoPeso: Number(obra.acrescimoPeso) || 0,
    };
    const aprov = aproveitar(perfis, opcoesAprov);
    for (const it of itens) {
      const b = aprov.porItem.get(it.itemId) ?? brutoVazio();
      it.pesosBrutos = b.pesos;
      it.valorPorMetro = b.valorPorMetro;
      if (p.maoObraPor === 'K' && p.maoObraSobre === 'B') {
        const item = obra.itens.find((i) => i.id === it.itemId);
        it.valores.maoObraFabricacao =
          b.pesos.total * (item?.maoObraFabricacao ?? 0);
        this.fechar(it);
      }
    }

    const base = this.consolidar(obra, itens, avisos);
    const pb = pesosVazios();
    for (const it of itens)
      for (const k of Object.keys(pb) as (keyof Pesos)[])
        pb[k] += it.pesosBrutos[k];
    for (const k of Object.keys(pb) as (keyof Pesos)[]) pb[k] = r3(pb[k]);
    const ipiSol = 1 + p.ipiCompraSolido / 100;
    const ipiTub = 1 + p.ipiCompraTubular / 100;
    const benef = (c: string) =>
      c === 'solidoBeneficiado' ||
      c === 'tubularBeneficiado' ||
      c === 'ventilado';
    const pesoSobras = aprov.grupos.reduce((t, g) => t + g.pesoSobras, 0);
    const aproveitamento: Aproveitamento = {
      pesosBrutos: pb,
      pesoSobras: r3(pesoSobras),
      perda:
        pb.total > 0 ? r2(((pb.total - base.pesos.total) / pb.total) * 100) : 0,
      barras: aprov.grupos.reduce((t, g) => t + g.barras, 0),
      valorAluminioBruto: r2(
        (pb.solidoNatural + pb.solidoBeneficiado) *
          obra.valorKgSolido *
          ipiSol +
          (pb.tubularNatural + pb.tubularBeneficiado) *
            obra.valorKgTubular *
            ipiTub +
          pb.ventilado * obra.valorKgVentilado * ipiSol,
      ),
      valorBeneficiamentoBruto: r2(
        aprov.grupos
          .filter((g) => benef(g.categoria))
          .reduce((t, g) => t + g.pesoBruto * valorKgCor(g.cor), 0),
      ),
      valorPorMetro: r2(itens.reduce((t, i) => t + i.valorPorMetro, 0)),
      valorSucata: r2(pesoSobras * (Number(p.valorSucataKg) || 0)),
      grupos: aprov.grupos,
      barrasEspeciais: opcoes.pesoBarrasEspeciais
        ? simularBarrasEspeciais(perfis, aprov.grupos, {
            ...opcoesAprov,
            pesoMinimo: opcoes.pesoBarrasEspeciais,
            de: Number(p.otimizacaoDe) || 0,
            ate: Number(p.otimizacaoAte) || 0,
            intervalo: Number(p.otimizacaoIntervalo) || 0,
          })
        : [],
    };
    return { ...base, aproveitamento };
  }

  /**
   * Preco de venda da obra. Com `dto`, guarda a escolha na obra (como a tela do SCE antigo);
   * sem ele, usa a ultima escolha guardada.
   */
  async preco(
    obraId: number,
    dto?: FormarPrecoDto,
    opcoes: OpcoesCalculo = {},
  ): Promise<ResultadoPreco> {
    const obra = await this.obras.findOneBy({ id: obraId });
    if (!obra) throw new NotFoundException(`Obra ${obraId} não encontrada`);
    const config: ConfigPreco = dto
      ? {
          metodo: dto.metodo,
          valor: dto.valor,
          valorAcessorios: dto.valorAcessorios ?? 0,
          arredondarAcessorios: dto.arredondarAcessorios ?? false,
          arredondarValor: dto.arredondarValor ?? false,
        }
      : {
          metodo: obra.precoMetodo as MetodoPreco,
          valor: obra.precoValor,
          valorAcessorios: obra.precoValorAcessorios,
          arredondarAcessorios: obra.precoArredondarAcessorios,
          arredondarValor: obra.precoArredondarValor,
        };
    if (!dto && obra.precoMetodo === null) {
      throw new BadRequestException(
        'Esta obra ainda não tem preço formado. Escolha o método de cálculo.',
      );
    }
    const erro = erroConfigPreco(config);
    if (erro) throw new BadRequestException(erro);

    const calculo = await this.calcular(obraId, opcoes);
    const p = await this.parametros.obter();
    const resultado = formarPreco(calculo, config, {
      icmsVenda: Number(p.icmsVenda) || 0,
      ipiVenda: Number(p.ipiVenda) || 0,
    });
    if (dto) {
      await this.obras.update(obraId, {
        precoMetodo: config.metodo,
        precoValor: config.valor,
        precoValorAcessorios: config.valorAcessorios,
        precoArredondarAcessorios: config.arredondarAcessorios,
        precoArredondarValor: config.arredondarValor,
      });
    }
    return resultado;
  }

  private calcularItem(
    obra: Obra,
    item: ObraItem,
    p: Parametros,
    cores: Map<string, Cor>,
    valorKgCor: (codigo: string) => number,
    comContramarco: boolean,
    perfis: CortePerfil[],
  ): ResultadoItem {
    const resultado: ResultadoItem = {
      itemId: item.id,
      numero: item.numero,
      tipo: item.tipo,
      esquadria: item.esquadria.codigo,
      descricao: item.esquadria.descricao,
      quantidade: item.quantidade,
      largura: item.largura,
      altura: item.altura,
      calcula: item.calcula,
      cortes: [],
      vidros: [],
      acessorios: [],
      pesos: pesosVazios(),
      valores: valoresVazios(),
      pesosBrutos: pesosVazios(),
      valorPorMetro: 0,
      erros: [],
      avisos: avisosDeTolerancia(item, item.esquadria),
    };
    if (!item.calcula) return resultado;

    // A composicao do item vale mais que o modelo (o modelo pode ter mudado depois do orcamento).
    const linhas: ComponenteBase[] = item.componentes.length
      ? item.componentes.filter((c) => comContramarco || c.origem === 'E')
      : [
          ...item.esquadria.componentes,
          ...(comContramarco && item.contramarco
            ? item.contramarco.componentes
            : []),
        ];

    // Vidro do item no lugar do vidro generico; EV = espessura do primeiro vidro do modelo.
    const materialDa = (l: ComponenteBase): Material | null =>
      l.material && ehCoringa(l.material) && item.vidro
        ? item.vidro
        : l.material;
    const primeiroVidro = linhas
      .map(materialDa)
      .find((m) => m?.grupo === '03' && m.chapa);
    const corItem = item.corCodigo ?? NATURAL;

    const base: Variaveis = {
      L: item.largura,
      H: item.altura,
      M: item.m ?? 0,
      N: item.n ?? 0,
      EV: primeiroVidro?.chapa?.espessuraMm ?? 0,
      FO: obra.fornecedor,
      AN: cores.get(corItem)?.faixa ?? 1,
    };
    for (const aux of [
      'a',
      'b',
      'c',
      'd',
      'e',
      'f',
      'g',
      'i',
      'j',
      'x',
      'y',
      'z',
    ] as const) {
      base[aux.toUpperCase()] = item[aux] ?? 0;
    }
    const vars: Variaveis = {
      ...base,
      O: valorConstante(item.o, base),
      P: valorConstante(item.p, base),
      Q: valorConstante(item.q, base),
      R: valorConstante(item.r, base),
    };

    const acrescimo = 1 + (Number(obra.acrescimoPeso) || 0) / 100;
    const desconto = (angulo: string | null): number => {
      if (angulo === '45/45') return p.descontoSerra4545;
      if (angulo === '45/90' || angulo === '90/45') return p.descontoSerra4590;
      if (angulo === '90/90') return p.descontoSerra9090;
      return p.descontoSerraOutros;
    };

    linhas.forEach((linha, indice) => {
      const material = materialDa(linha);
      const quem = `${linha.classe} ${material?.codigo ?? linha.materialCodigoAntigo ?? '?'}`;
      try {
        if (!material) {
          resultado.erros.push(
            `${quem}: material ${linha.materialCodigoAntigo ?? ''} não cadastrado (linha ${indice + 1})`,
          );
          return;
        }
        for (const campo of [
          'quantidade',
          'formula',
          'formula2',
          'condicao',
        ] as const) {
          if (parentesesSemFechar(linha[campo])) {
            resultado.avisos.push(
              `${quem}: ${campo} sem fechar parênteses (fechado no fim)`,
            );
          }
        }

        if (material.grupo === '02') {
          // Nos acessorios a condicao olha o tamanho de cada modulo (L/M, H/N).
          const porModulo = {
            ...vars,
            L: base.M ? Number(base.L) / Number(base.M) : base.L,
            H: base.N ? Number(base.H) / Number(base.N) : base.H,
          };
          if (!condicaoVerdadeira(linha.condicao, porModulo)) return;
          this.acessorio(resultado, item, linha, material, vars);
          return;
        }
        if (!condicaoVerdadeira(linha.condicao, vars)) return;

        if (material.grupo === '03') {
          this.vidro(resultado, item, linha, material, vars);
          return;
        }

        // Perfil (C02): quantidade vazia nao gera corte.
        const perfil = material.perfil;
        if (!perfil) return;
        const quantidade = arredondarQuantidade(
          avaliarNumero(linha.quantidade, vars) * item.quantidade,
        );
        if (quantidade <= 0) return;
        const medidaBase = avaliarNumero(linha.formula, vars);
        const cor = perfil.beneficiavel ? corItem : NATURAL;
        const pesoKg =
          (medidaBase / 1000) * perfil.pesoMetroKg * quantidade * acrescimo;
        const beneficiado = cor !== NATURAL;
        const categoria: CategoriaPeso =
          perfil.tipoSecao === 'S'
            ? beneficiado
              ? 'solidoBeneficiado'
              : 'solidoNatural'
            : perfil.tipoSecao === 'T'
              ? beneficiado
                ? 'tubularBeneficiado'
                : 'tubularNatural'
              : 'ventilado';

        resultado.cortes.push({
          item: item.numero,
          tipo: item.tipo,
          classe: linha.classe,
          material: ref(material),
          cor,
          medida: r2(medidaBase + desconto(linha.angulo)),
          angulo: linha.angulo,
          quantidade,
          pesoKg: r3(pesoKg),
          categoria,
          uso: linha.uso,
          posicao: linha.posicao,
          observacao: linha.observacao,
        });
        perfis.push({
          itemId: item.id,
          item: item.numero,
          materialId: material.id,
          codigo: material.codigo,
          descricao: material.descricao,
          cor,
          medida: r2(medidaBase + desconto(linha.angulo)),
          quantidade,
          angulo: linha.angulo,
          comprimentoBarraMm: perfil.comprimentoBarraMm,
          pesoMetroKg: perfil.pesoMetroKg,
          categoria,
          valorMetro:
            perfil.tipoSecao === 'P' ? Number(perfil.valorMetro) || 0 : 0,
        });
        resultado.pesos[categoria] += pesoKg;
        if (beneficiado || categoria === 'ventilado') {
          resultado.valores.beneficiamento += pesoKg * valorKgCor(cor);
        }
        if (p.maoObraPor === 'K')
          resultado.valores.maoObraFabricacao +=
            pesoKg * item.maoObraFabricacao;
      } catch (e) {
        resultado.erros.push(
          `${quem}: ${(e as Error).message} (linha ${indice + 1})`,
        );
      }
    });

    const v = resultado.valores;
    const pz = resultado.pesos;
    const ipiSol = 1 + p.ipiCompraSolido / 100;
    const ipiTub = 1 + p.ipiCompraTubular / 100;
    v.aluminio =
      (pz.solidoNatural + pz.solidoBeneficiado) * obra.valorKgSolido * ipiSol +
      (pz.tubularNatural + pz.tubularBeneficiado) *
        obra.valorKgTubular *
        ipiTub +
      pz.ventilado * obra.valorKgVentilado * ipiSol;
    v.acessorioExtra = item.valorAcessorio * item.quantidade;
    v.maoObraInstalacao =
      (item.largura / 1000) *
      (item.altura / 1000) *
      item.maoObraInstalacao *
      item.quantidade;
    if (p.maoObraPor === 'H') {
      v.maoObraFabricacao =
        item.maoObraFabricacao * item.quantidade * p.valorHora;
    }
    this.fechar(resultado);
    return resultado;
  }

  /** C09: vidro/chapa pela formula (largura) e formula 2 (altura). */
  private vidro(
    r: ResultadoItem,
    item: ObraItem,
    linha: ComponenteBase,
    material: Material,
    vars: Variaveis,
  ): void {
    if (!linha.formula) return;
    const quantidade = arredondarQuantidade(
      avaliarNumero(linha.quantidade, vars, 1) * item.quantidade,
    );
    const largura = r2(avaliarNumero(linha.formula, vars));
    const altura = r2(avaliarNumero(linha.formula2, vars));
    const m2 = (largura / 1000) * (altura / 1000) * quantidade;
    const valor = m2 * (material.chapa?.valorM2 ?? 0);
    r.vidros.push({
      item: item.numero,
      tipo: item.tipo,
      material: ref(material),
      largura,
      altura,
      quantidade,
      m2: r3(m2),
      valor: r2(valor),
      espessuraMm: material.chapa?.espessuraMm ?? null,
      uso: linha.uso,
      uso2: linha.uso2,
    });
    r.valores.vidros += valor;
  }

  /** C08: acessorio por quantidade, ou por medida (formula) x quantidade. */
  private acessorio(
    r: ResultadoItem,
    item: ObraItem,
    linha: ComponenteBase,
    material: Material,
    vars: Variaveis,
  ): void {
    const ac = material.acessorio;
    const emMm = ac?.medidaEmMm ?? false;
    let quantidade = arredondarQuantidade(
      avaliarNumero(linha.quantidade, vars, 1) * item.quantidade,
    );
    if (linha.formula) {
      const medida = avaliarNumero(linha.formula, vars);
      // Como no SCE antigo: em mm vira metro; senao conta a medida inteira + 1.
      quantidade = (emMm ? medida / 1000 : Math.floor(medida) + 1) * quantidade;
    } else if (emMm) {
      quantidade = quantidade / 1000;
    }
    quantidade = arredondarQuantidade(quantidade);
    if (quantidade <= 0) return;
    const porEmbalagem = ac?.qtdEmbalagem || 1;
    const valor =
      (material.valorNatural / porEmbalagem) *
      quantidade *
      (1 + material.ipiPercentual / 100);
    r.acessorios.push({
      item: item.numero,
      tipo: item.tipo,
      classe: linha.classe,
      material: ref(material),
      unidade: material.unidade,
      quantidade,
      porEmbalagem,
      embalagens: arredondarQuantidade(quantidade / porEmbalagem),
      valor: r2(valor),
      valorUnitario: r2(material.valorNatural / porEmbalagem),
      ipiPercentual: material.ipiPercentual,
    });
    r.valores.acessorios += valor;
  }

  private fechar(r: { pesos: Pesos; valores: Valores }): void {
    const pz = r.pesos;
    pz.total =
      pz.solidoNatural +
      pz.solidoBeneficiado +
      pz.tubularNatural +
      pz.tubularBeneficiado +
      pz.ventilado;
    for (const k of Object.keys(pz) as (keyof Pesos)[]) pz[k] = r3(pz[k]);
    const v = r.valores;
    v.total =
      v.aluminio +
      v.beneficiamento +
      v.acessorios +
      v.acessorioExtra +
      v.vidros +
      v.maoObraFabricacao +
      v.maoObraInstalacao;
    for (const k of Object.keys(v) as (keyof Valores)[]) v[k] = r2(v[k]);
  }

  private consolidar(
    obra: Obra,
    itens: ResultadoItem[],
    avisos: string[],
  ): Omit<ResultadoObra, 'aproveitamento'> {
    const pesos = pesosVazios();
    const valores = valoresVazios();
    const cortes = new Map<string, ResultadoObra['listaCorte'][number]>();
    const vidros = new Map<string, ResultadoObra['vidros'][number]>();
    const acessorios = new Map<string, ResultadoObra['acessorios'][number]>();
    const rotulo = (i: { item: number; tipo: string | null }) =>
      i.tipo || String(i.item);
    const juntar = (lista: string[], nome: string) => {
      if (!lista.includes(nome)) lista.push(nome);
    };

    for (const it of itens) {
      for (const k of Object.keys(pesos) as (keyof Pesos)[])
        pesos[k] += it.pesos[k];
      for (const k of Object.keys(valores) as (keyof Valores)[])
        valores[k] += it.valores[k];
      for (const c of it.cortes) {
        const chave = `${c.material.id}|${c.cor}|${c.medida}|${c.angulo ?? ''}`;
        const atual = cortes.get(chave);
        if (atual) {
          atual.quantidade += c.quantidade;
          atual.pesoKg = r3(atual.pesoKg + c.pesoKg);
          juntar(atual.itens, rotulo(c));
        } else {
          cortes.set(chave, {
            material: c.material,
            cor: c.cor,
            medida: c.medida,
            angulo: c.angulo,
            quantidade: c.quantidade,
            pesoKg: c.pesoKg,
            categoria: c.categoria,
            itens: [rotulo(c)],
          });
        }
      }
      for (const v of it.vidros) {
        const chave = `${v.material.id}|${v.largura}|${v.altura}`;
        const atual = vidros.get(chave);
        if (atual) {
          atual.quantidade += v.quantidade;
          atual.m2 = r3(atual.m2 + v.m2);
          atual.valor = r2(atual.valor + v.valor);
          juntar(atual.itens, rotulo(v));
        } else {
          vidros.set(chave, {
            material: v.material,
            largura: v.largura,
            altura: v.altura,
            quantidade: v.quantidade,
            m2: v.m2,
            valor: v.valor,
            espessuraMm: v.espessuraMm,
            itens: [rotulo(v)],
          });
        }
      }
      for (const a of it.acessorios) {
        const chave = String(a.material.id);
        const atual = acessorios.get(chave);
        if (atual) {
          atual.quantidade = r3(atual.quantidade + a.quantidade);
          atual.valor = r2(atual.valor + a.valor);
          juntar(atual.itens, rotulo(a));
        } else {
          acessorios.set(chave, {
            material: a.material,
            unidade: a.unidade,
            quantidade: a.quantidade,
            porEmbalagem: a.porEmbalagem,
            embalagens: a.embalagens,
            valor: a.valor,
            valorUnitario: a.valorUnitario,
            ipiPercentual: a.ipiPercentual,
            itens: [rotulo(a)],
          });
        }
      }
    }
    for (const k of Object.keys(pesos) as (keyof Pesos)[])
      pesos[k] = r3(pesos[k]);
    for (const k of Object.keys(valores) as (keyof Valores)[])
      valores[k] = r2(valores[k]);

    const porCodigo = <T extends { material: RefMaterial }>(a: T, b: T) =>
      a.material.codigo.localeCompare(b.material.codigo);
    return {
      obra: {
        id: obra.id,
        numero: obra.numero,
        nome: obra.nome,
        cliente: obra.cliente?.nome ?? obra.nomeCliente,
      },
      itens,
      // Lista de corte: por perfil e cor, das maiores medidas para as menores (como a apropriacao).
      listaCorte: [...cortes.values()].sort(
        (a, b) =>
          porCodigo(a, b) || a.cor.localeCompare(b.cor) || b.medida - a.medida,
      ),
      vidros: [...vidros.values()].sort(porCodigo),
      // Embalagens pelo total da obra (o mesmo acessorio somado em todos os itens).
      acessorios: [...acessorios.values()]
        .map((a) => ({
          ...a,
          embalagens: arredondarQuantidade(a.quantidade / a.porEmbalagem),
        }))
        .sort(porCodigo),
      pesos,
      valores,
      totalErros: itens.reduce((t, i) => t + i.erros.length, 0),
      avisos,
    };
  }
}

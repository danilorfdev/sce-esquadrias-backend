import type { INestApplicationContext } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { Repository } from 'typeorm';
import { Cor } from '../cores/cor.entity';
import { CLASSES, ClasseComponente } from '../esquadrias/classes';
import { Esquadria } from '../esquadrias/esquadria.entity';
import { Material } from '../materiais/material.entity';
import { ObraCor } from '../obras/obra-cor.entity';
import { ObraItemComponente } from '../obras/obra-item-componente.entity';
import { AUXILIARES, ObraItem } from '../obras/obra-item.entity';
import { Obra } from '../obras/obra.entity';
import { ParametrosService } from '../parametros/parametros.service';
import { lerBtrieve, RegistroAntigo } from './btrieve';
import { camposDaLinha } from './importar-esquadrias';
import { novaEtapa, RelatorioEtapa } from './relatorio';

const num = (t: string | undefined): number => Number(t) || 0;
const inteiro = (t: string | undefined): number | null =>
  t && Number.isFinite(Number(t)) ? Math.round(Number(t)) : null;
const texto = (t: string | undefined, max: number): string | null =>
  t ? t.toUpperCase().slice(0, max) : null;
const expressao = (t: string | undefined): string | null =>
  t ? t.replace(/\s+/g, '').toUpperCase().slice(0, 30) || null : null;

/** O nome do arquivo varia de maiusculas/minusculas (Cadcores.btr). */
function arquivo(pasta: string, nome: string, ext: string): string {
  const achado = readdirSync(pasta).find(
    (f) => f.toUpperCase() === `${nome}.${ext}`.toUpperCase(),
  );
  return join(pasta, achado ?? `${nome}.${ext}`);
}

const lerLista = (
  pasta: string,
  nome: string,
  tolerante = false,
): RegistroAntigo[] => {
  const dir = join(pasta, 'LISTA');
  const btr = arquivo(dir, nome, 'BTR');
  return existsSync(btr)
    ? lerBtrieve(btr, arquivo(dir, nome, 'VAR'), tolerante)
    : [];
};

/** AAAAMMDD -> AAAA-MM-DD. */
const data = (t: string | undefined): string | null =>
  t && /^\d{8}$/.test(t)
    ? `${t.slice(0, 4)}-${t.slice(4, 6)}-${t.slice(6, 8)}`
    : null;

/**
 * Parametros (CADPARAM + CADTAXA) e cores (Cadcores + as cores usadas nas obras, com o valor/kg
 * e a faixa de acessorio da obra mais recente). Cor que ja existe so ganha valor/kg e faixa.
 */
export async function importarCadastros(
  app: INestApplicationContext,
  pasta: string,
  simular: boolean,
): Promise<RelatorioEtapa> {
  const param = lerLista(pasta, 'CADPARAM')[0];
  const taxa = lerLista(pasta, 'CADTAXA')[0];
  const cadcores = lerLista(pasta, 'Cadcores');
  const obraCores = lerLista(pasta, 'OBRAAX02', true);
  const itens = lerLista(pasta, 'CADOBRAS');
  const relatorio = novaEtapa('cadastros', cadcores.length + (param ? 1 : 0));

  if (param && !simular) {
    await app.get(ParametrosService).atualizar({
      valorKgSolido: num(param.ALUMINIO_SOLIDO),
      valorKgTubular: num(param.ALUMINIO_TUBULA),
      valorKgVentilado: num(param.SOLIDO_VENTILA),
      ipiCompraSolido: num(param.PERC_IPI_SOL),
      ipiCompraTubular: num(param.PERC_IPI_TUB),
      ipiVenda: num(param.PERC_IPI),
      icmsVenda: num(param.PERC_ICMS),
      acrescimoPeso: num(param.PERCENT_PESO),
      descontoSerra4545: num(param.ANGULO_4545),
      descontoSerra4590: num(param.ANGULO_4590),
      descontoSerra9090: num(param.ANGULO_9090),
      descontoSerraOutros: num(param.DESCONTO_SERRA),
      descontoBarra: num(param.DESCONTO_ANOD),
      maoObraPor: param.PESO_HORA === 'H' ? 'H' : 'K',
      maoObraSobre: param.CALCULO_MO === 'B' ? 'B' : 'L',
      valorHora: num(param.VLR_HORA),
      valorSucataKg: num(param.VLR_SUCATA),
      otimizacaoDe: num(param.MEDIDA_A),
      otimizacaoAte: num(param.MEDIDA_B),
      otimizacaoIntervalo: num(param.MEDIDA_C),
      taxaTransporte: num(taxa?.TRANSPORTE),
      taxaFinanceira: num(taxa?.TAXA_FINANCEIRA),
      taxaOutros: num(taxa?.OUTROS),
    });
  }
  if (param) {
    relatorio.importados.push({
      codigoAntigo: 'CADPARAM',
      codigo: 'parâmetros',
      descricao: '',
      motivo: '',
    });
  }

  // Cor -> dados: primeiro o Cadcores; depois as cores dos itens das obras.
  const novas = new Map<
    string,
    { descricao: string; valorKg: number; faixa: number }
  >();
  for (const c of cadcores) {
    novas.set(c.COD_COR.toUpperCase(), {
      descricao: (c.DESCRICAO_COR || c.COD_COR).toUpperCase(),
      valorKg: num(c.VALOR_COR),
      faixa: inteiro(c.FAIXA_COR) || 1,
    });
  }
  const nomes = new Map<string, string>();
  for (const i of itens)
    if (i.GRUPO && i.ACABAMENTO)
      nomes.set(i.GRUPO.toUpperCase(), i.ACABAMENTO.toUpperCase());
  for (const oc of obraCores) {
    const codigo = oc.CODIGO_COR?.toUpperCase();
    if (!codigo || novas.has(codigo)) continue;
    novas.set(codigo, {
      descricao: nomes.get(codigo) ?? codigo,
      valorKg: num(oc.VALOR_POR_KG),
      faixa: inteiro(oc.COR_ACESSPRIOS) || 1,
    });
  }
  for (const [codigo, descricao] of nomes) {
    if (!novas.has(codigo))
      novas.set(codigo, { descricao, valorKg: 0, faixa: 1 });
  }
  if (!novas.has('NATURAL'))
    novas.set('NATURAL', {
      descricao: 'MATERIAIS SEM ACABAMENTO',
      valorKg: 0,
      faixa: 1,
    });

  const repositorio = app.get<Repository<Cor>>(getRepositoryToken(Cor));
  const existentes = new Map(
    (await repositorio.find()).map((c) => [c.codigo.toUpperCase(), c]),
  );
  for (const [codigo, dados] of novas) {
    const linha = {
      codigoAntigo: codigo,
      codigo,
      descricao: dados.descricao,
      motivo: '',
    };
    const atual = existentes.get(codigo);
    if (!simular) {
      await repositorio.save(
        atual
          ? Object.assign(atual, { valorKg: dados.valorKg, faixa: dados.faixa })
          : repositorio.create({
              codigo: codigo.slice(0, 20),
              descricao: dados.descricao.slice(0, 120),
              valorKg: dados.valorKg,
              faixa: dados.faixa,
              ativo: true,
            }),
      );
    }
    if (atual)
      relatorio.pulados.push({
        ...linha,
        motivo: 'cor já existia: valor/kg e faixa atualizados',
      });
    else relatorio.importados.push(linha);
  }
  return relatorio;
}

/** Obras (CADOBRED), itens (CADOBRAS), % de peso (OBRAAX01) e cores da obra (OBRAAX02). */
export async function importarObras(
  app: INestApplicationContext,
  pasta: string,
  simular: boolean,
): Promise<RelatorioEtapa> {
  const obras = lerLista(pasta, 'CADOBRED');
  const itensPorObra = new Map<string, RegistroAntigo[]>();
  for (const i of lerLista(pasta, 'CADOBRAS')) {
    itensPorObra.set(i.NUM_ORCAMENTO, [
      ...(itensPorObra.get(i.NUM_ORCAMENTO) ?? []),
      i,
    ]);
  }
  const percentual = new Map(
    lerLista(pasta, 'OBRAAX01', true).map((p) => [p.OBRA, num(p.PERCENTUAL)]),
  );
  // Formacao de preco usada por ultimo em cada obra (CAPRVEND guarda o metodo por item).
  const precoPorObra = new Map<
    string,
    { metodo: number; valor: number; acess: number }
  >();
  for (const c of lerLista(pasta, 'CAPRVEND', true)) {
    if (c.TIPO_CALCULO === '' || precoPorObra.has(c.COD_OBRA)) continue;
    const metodo = Number(c.TIPO_CALCULO);
    if ([1, 2, 3, 4, 5, 6, 8, 9, 0].includes(metodo)) {
      precoPorObra.set(c.COD_OBRA, {
        metodo,
        valor: num(c.TIPO_VALOR),
        acess: num(c.TIPO_ACESSORIO),
      });
    }
  }
  const coresPorObra = new Map<string, RegistroAntigo[]>();
  for (const c of lerLista(pasta, 'OBRAAX02', true)) {
    if (c.OBRA)
      coresPorObra.set(c.OBRA, [...(coresPorObra.get(c.OBRA) ?? []), c]);
  }

  const relatorio = novaEtapa('obras', obras.length);
  const repositorio = app.get<Repository<Obra>>(getRepositoryToken(Obra));
  const esquadrias = new Map(
    (
      await app
        .get<Repository<Esquadria>>(getRepositoryToken(Esquadria))
        .find({ select: { id: true, codigo: true } })
    ).map((e) => [e.codigo, e.id]),
  );
  const cores = new Set(
    (
      await app
        .get<Repository<Cor>>(getRepositoryToken(Cor))
        .find({ select: { codigo: true } })
    ).map((c) => c.codigo),
  );
  const existentes = new Set(
    (await repositorio.find({ select: { numero: true } })).map((o) => o.numero),
  );
  const padrao = await app.get(ParametrosService).obter();

  // Composicao de cada item (COMPOBRA). O arquivo guarda versoes repetidas da mesma linha:
  // fica a ultima de cada esquadria|classe|material|numerador.
  const composicaoPorItem = new Map<string, Map<string, RegistroAntigo>>();
  for (const c of lerLista(pasta, 'COMPOBRA', true)) {
    const chave = `${c.NUM_OS}|${num(c.ITEM_OS)}`;
    const linhas =
      composicaoPorItem.get(chave) ?? new Map<string, RegistroAntigo>();
    linhas.set(`${c.ITEM_GRUPO}|${c.COD_GR_ITEM}|${c.NUMERADOR}`, c);
    composicaoPorItem.set(chave, linhas);
  }
  const materialPorCodigoAntigo = new Map(
    (
      await app
        .get<Repository<Material>>(getRepositoryToken(Material))
        .find({ select: { id: true, codigoAntigo: true } })
    )
      .filter((m) => m.codigoAntigo)
      .map((m) => [m.codigoAntigo as string, m]),
  );
  const composicaoDoItem = (
    i: RegistroAntigo,
    avisar: (motivo: string) => void,
  ): ObraItemComponente[] => {
    const linhas = [
      ...(composicaoPorItem
        .get(`${i.NUM_ORCAMENTO}|${num(i.ITEM_ORCAMENTO)}`)
        ?.values() ?? []),
    ];
    const ordem = new Map<string, number>();
    return linhas
      .map((l) => ({
        l,
        modelo: l.ITEM_GRUPO.slice(0, -2).trim(),
        classe: l.ITEM_GRUPO.slice(-2) as ClasseComponente,
      }))
      .filter(
        ({ modelo, classe }) =>
          CLASSES.includes(classe) &&
          (modelo === i.ITEM_GRUPO || modelo === i.ITENGRUPO_CM),
      )
      .map((x) => ({ ...x, origem: x.modelo === i.ITEM_GRUPO ? 'E' : 'C' }))
      .sort(
        (a, b) =>
          a.origem.localeCompare(b.origem) * -1 ||
          CLASSES.indexOf(a.classe) - CLASSES.indexOf(b.classe) ||
          Number(a.l.NUMERADOR) - Number(b.l.NUMERADOR),
      )
      .map(({ l, classe, origem }) => {
        const material = materialPorCodigoAntigo.get(l.COD_GR_ITEM);
        if (!material)
          avisar(
            `item ${num(i.ITEM_ORCAMENTO)}: material ${l.COD_GR_ITEM} da composição não existe no cadastro`,
          );
        const chaveOrdem = `${origem}${classe}`;
        const n = (ordem.get(chaveOrdem) ?? 0) + 1;
        ordem.set(chaveOrdem, n);
        return Object.assign(new ObraItemComponente(), {
          ...camposDaLinha(l, classe, n, material),
          origem,
        });
      });
  };

  for (const o of obras) {
    const numero = o.NUM_ORCAMENTO.toUpperCase();
    const linha = {
      codigoAntigo: o.NUM_ORCAMENTO,
      codigo: numero,
      descricao: o.NOME_OBRA,
      motivo: '',
    };
    if (!numero || existentes.has(numero)) {
      relatorio.pulados.push({ ...linha, motivo: 'já existe' });
      continue;
    }
    const avisar = (motivo: string) =>
      relatorio.avisos.push({ ...linha, motivo });

    const vistos = new Set<string>();
    const coresDaObra = (coresPorObra.get(o.NUM_ORCAMENTO) ?? [])
      .filter(
        (c) =>
          c.CODIGO_COR && !vistos.has(c.CODIGO_COR) && vistos.add(c.CODIGO_COR),
      )
      .map((c) =>
        Object.assign(new ObraCor(), {
          corCodigo: c.CODIGO_COR.toUpperCase().slice(0, 20),
          valorKg: num(c.VALOR_POR_KG),
        }),
      );

    const itens: ObraItem[] = [];
    for (const i of itensPorObra.get(o.NUM_ORCAMENTO) ?? []) {
      const esquadriaId = esquadrias.get(i.ITEM_GRUPO.toUpperCase());
      if (!esquadriaId) {
        avisar(
          `item ${num(i.ITEM_ORCAMENTO)}: esquadria ${i.ITEM_GRUPO} não existe, item não importado`,
        );
        continue;
      }
      const contramarcoId = i.ITENGRUPO_CM
        ? esquadrias.get(i.ITENGRUPO_CM.toUpperCase())
        : undefined;
      if (i.ITENGRUPO_CM && !contramarcoId) {
        avisar(
          `item ${num(i.ITEM_ORCAMENTO)}: contramarco ${i.ITENGRUPO_CM} não existe`,
        );
      }
      const cor = i.GRUPO ? i.GRUPO.toUpperCase() : null;
      const auxiliares = Object.fromEntries(
        AUXILIARES.map((a) => [a, inteiro(i[a.toUpperCase()])]),
      );
      itens.push(
        Object.assign(new ObraItem(), {
          numero: num(i.ITEM_ORCAMENTO),
          tipo: texto(i.TIPO_ESQUADRIA, 10),
          esquadriaId,
          contramarcoId: contramarcoId ?? null,
          quantidade: inteiro(i.QUANTIDADE_ITEM) || 1,
          largura: inteiro(i.L) ?? 0,
          altura: inteiro(i.H) ?? 0,
          ...auxiliares,
          m: inteiro(i.M),
          n: inteiro(i.N),
          o: expressao(i.O),
          p: expressao(i.P),
          q: expressao(i.Q),
          r: expressao(i.R),
          corCodigo: cor && cores.has(cor) ? cor : null,
          vidroId: null,
          localizacao: texto(i.LOCALIZCAO, 40),
          maoObraFabricacao: num(i.VLR_MO_FABRIC),
          maoObraInstalacao: num(i.VLR_MO_INSTAL),
          valorAcessorio: num(i.VALOR_ACESSORIO),
          calcula: i.CALCULA !== 'N',
          observacao: null,
          componentes: composicaoDoItem(i, avisar),
        }),
      );
    }

    if (!simular) {
      await repositorio.save(
        repositorio.create({
          numero: numero.slice(0, 10),
          nome: (o.NOME_OBRA || numero).toUpperCase().slice(0, 60),
          clienteId: null,
          nomeCliente: texto(o.NOME_CLIENTE, 60),
          aosCuidados: texto(o.AOS_CUIDADOS, 40),
          endereco: texto(o.ENDERECO_OBRA, 80),
          telefone: o.TELEFONE || null,
          data: data(o.DATA),
          valorKgSolido: num(o.VALOR_SOLIDO) || padrao.valorKgSolido,
          valorKgTubular: num(o.VALOR_TUBULAR) || padrao.valorKgTubular,
          valorKgVentilado: num(o.VALOR_VENTILADO) || padrao.valorKgVentilado,
          acrescimoPeso:
            percentual.get(o.NUM_ORCAMENTO) ?? padrao.acrescimoPeso,
          fornecedor: inteiro(o.FORNEC_BR_FE) ?? 1,
          observacoes: null,
          precoMetodo: precoPorObra.get(o.NUM_ORCAMENTO)?.metodo ?? null,
          precoValor: precoPorObra.get(o.NUM_ORCAMENTO)?.valor ?? 0,
          precoValorAcessorios: precoPorObra.get(o.NUM_ORCAMENTO)?.acess ?? 0,
          cores: coresDaObra,
          itens,
        }),
      );
    }
    relatorio.importados.push({ ...linha, motivo: `${itens.length} itens` });
  }
  return relatorio;
}

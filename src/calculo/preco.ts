/**
 * Formacao do preco de venda (CAPRVEND.C01, tela VIRTUAL.C10 e resumo CADOBRAS.C11 do SCE antigo).
 *
 * Metodos (TIPO_CALCULO):
 *  1  R$/kg x peso liquido
 *  2  R$/kg x peso bruto (liquido + fator de perda do aproveitamento)
 *  3  % sobre os custos com peso bruto, com ICMS e IPI por dentro
 *  4  R$/kg x peso liquido + acessorios + vidros
 *  5  R$/kg x peso liquido + multiplicador x acessorios + vidros
 *  6  % sobre os custos com peso liquido, com ICMS e IPI por dentro
 *  8  materia-prima + anodizacao/pintura + lucro %
 *  9  materia-prima + anod/pint + mao de obra, com ICMS e IPI por dentro, + lucro %
 *  0  materia-prima + anod/pint + mao de obra + lucro %
 * (O 7 existia so no relatorio do SCE antigo, sem calculo nem opcao na tela.)
 */
import type { ResultadoItem, ResultadoObra } from './calculo.service';

export const METODOS_PRECO = [1, 2, 3, 4, 5, 6, 8, 9, 0] as const;
export type MetodoPreco = (typeof METODOS_PRECO)[number];

export const NOME_METODO: Record<MetodoPreco, string> = {
  1: 'R$/kg sobre o peso líquido',
  2: 'R$/kg sobre o peso bruto',
  3: '% sobre os custos (peso bruto) + ICMS e IPI',
  4: 'R$/kg sobre o peso líquido + acessórios',
  5: 'R$/kg sobre o peso líquido + multiplicador dos acessórios',
  6: '% sobre os custos (peso líquido) + ICMS e IPI',
  8: 'Matéria-prima + anodização/pintura + lucro',
  9: 'Matéria-prima + anod./pint. + mão de obra + ICMS e IPI + lucro',
  0: 'Matéria-prima + anod./pint. + mão de obra + lucro',
};

export interface ConfigPreco {
  metodo: MetodoPreco;
  /** R$/kg (1, 2, 4, 5) ou % (3, 6, 8, 9, 0). */
  valor: number;
  /** Metodo 5: multiplicador dos acessorios. */
  valorAcessorios: number;
  /** Acessorios pelas embalagens inteiras da obra (fator de acessorios). */
  arredondarAcessorios: boolean;
  /** Valor do item sem centavos. */
  arredondarValor: boolean;
}

export interface Taxas {
  icmsVenda: number;
  ipiVenda: number;
}

export interface PrecoItem {
  itemId: number;
  numero: number;
  tipo: string | null;
  esquadria: string;
  descricao: string;
  quantidade: number;
  largura: number;
  altura: number;
  custo: number;
  valorVenda: number;
  valorUnitario: number;
}

export interface ResultadoPreco {
  config: ConfigPreco;
  descricao: string;
  /** % de perda aplicados (aproveitamento de barras e embalagens de acessorios). */
  fatores: { perda: number; perdaBeneficiado: number; acessorios: number };
  itens: PrecoItem[];
  resumo: {
    valorVenda: number;
    aluminio: number;
    beneficiamento: number;
    acessorios: number;
    acessorioExtra: number;
    vidros: number;
    porMetro: number;
    maoObraFabricacao: number;
    maoObraInstalacao: number;
    ipi: number;
    icms: number;
    lucro: number;
    percentualLucro: number;
    pesoLiquido: number;
    pesoBruto: number;
    m2: number;
    precoKg: number;
    valorM2: number;
    pesoM2Liquido: number;
    pesoM2Bruto: number;
  };
}

const r2 = (n: number) => Math.round(n * 100) / 100;
const r3 = (n: number) => Math.round(n * 1000) / 1000;
const pct = (p: number) => 1 + p / 100;
/** Fator de perda em %: quanto o primeiro passa do segundo. */
const fator = (maior: number, menor: number) =>
  menor > 0 && maior > menor ? (maior / menor - 1) * 100 : 0;
/** ICMS e IPI "por dentro": valor / (1 - %). */
const porDentro = (v: number, t: Taxas) => {
  let x = v;
  if (t.icmsVenda) x /= 1 - t.icmsVenda / 100;
  if (t.ipiVenda) x /= 1 - t.ipiVenda / 100;
  return x;
};

export function erroConfigPreco(c: ConfigPreco): string | null {
  if (!METODOS_PRECO.includes(c.metodo)) return 'Método de cálculo inválido';
  if ([1, 2, 3, 4, 5, 6].includes(c.metodo) && !(c.valor > 0))
    return 'Favor informar o valor ou percentual.';
  if (c.metodo === 5 && !(c.valorAcessorios > 0))
    return 'Favor informar o multiplicador dos acessórios.';
  return null;
}

export function formarPreco(
  calculo: ResultadoObra,
  config: ConfigPreco,
  taxas: Taxas,
): ResultadoPreco {
  const ap = calculo.aproveitamento;
  const benef = (p: ResultadoObra['pesos']) =>
    p.solidoBeneficiado + p.tubularBeneficiado + p.ventilado;
  const perda = fator(ap.pesosBrutos.total, calculo.pesos.total);
  const perdaBen = fator(benef(ap.pesosBrutos), benef(calculo.pesos));

  // Acessorios: valor pelas embalagens inteiras da obra / valor pelas quantidades.
  const acessSemArredondar = calculo.acessorios.reduce(
    (t, a) => t + a.valor,
    0,
  );
  const acessArredondado = calculo.acessorios.reduce(
    (t, a) =>
      t +
      (a.quantidade > 0
        ? a.valor * ((a.embalagens * a.porEmbalagem) / a.quantidade)
        : 0),
    0,
  );
  const perdaAcess = config.arredondarAcessorios
    ? fator(acessArredondado, acessSemArredondar)
    : 0;

  const { metodo, valor } = config;
  const precoDoItem = (it: ResultadoItem): number => {
    const v = it.valores;
    const pl = it.pesos.total;
    const extras = v.acessorioExtra + v.vidros + it.valorPorMetro;
    const mo = v.maoObraFabricacao + v.maoObraInstalacao;
    const anodBen = v.beneficiamento * pct(perdaBen);
    switch (metodo) {
      case 1:
        return pl * valor;
      case 2:
        return pl * pct(perda) * valor;
      case 3:
        return porDentro(
          (v.aluminio * pct(perda) + v.acessorios + mo + extras + anodBen) *
            pct(valor),
          taxas,
        );
      case 4:
        return pl * valor + v.acessorios + extras;
      case 5:
        return (
          pl * valor +
          (v.acessorios + v.acessorioExtra) * config.valorAcessorios +
          v.vidros +
          it.valorPorMetro
        );
      case 6:
        return porDentro(
          (v.aluminio + v.acessorios + mo + extras + anodBen) * pct(valor),
          taxas,
        );
      case 8:
      case 9:
      case 0: {
        const materia =
          v.aluminio * pct(perda) +
          v.acessorios * pct(perdaAcess) +
          extras +
          anodBen;
        if (metodo === 8) return materia * pct(valor);
        if (metodo === 9) return porDentro(materia + mo, taxas) * pct(valor);
        return (materia + mo) * pct(valor);
      }
    }
  };

  const itens: PrecoItem[] = calculo.itens.map((it) => {
    let venda = it.calcula ? precoDoItem(it) : 0;
    venda = config.arredondarValor ? Math.trunc(venda) : r2(venda);
    return {
      itemId: it.itemId,
      numero: it.numero,
      tipo: it.tipo,
      esquadria: it.esquadria,
      descricao: it.descricao,
      quantidade: it.quantidade,
      largura: it.largura,
      altura: it.altura,
      custo: r2(it.valores.total + it.valorPorMetro),
      valorVenda: venda,
      valorUnitario: it.quantidade ? r2(venda / it.quantidade) : venda,
    };
  });

  // Resumo (CADOBRAS.C11): nos metodos sobre o peso liquido o custo do aluminio e o liquido.
  const sobreLiquido = [1, 4, 5, 6].includes(metodo);
  const valorVenda = r2(itens.reduce((t, i) => t + i.valorVenda, 0));
  const soma = (f: (i: ResultadoItem) => number) =>
    calculo.itens.filter((i) => i.calcula).reduce((t, i) => t + f(i), 0);
  const aluminio = sobreLiquido
    ? calculo.valores.aluminio
    : ap.valorAluminioBruto;
  const beneficiamento = sobreLiquido
    ? calculo.valores.beneficiamento
    : ap.valorBeneficiamentoBruto;
  const acessorios = config.arredondarAcessorios
    ? acessArredondado
    : acessSemArredondar;
  const ipi = (valorVenda * taxas.ipiVenda) / 100;
  const icms = ((valorVenda - ipi) * taxas.icmsVenda) / 100;
  const custos =
    aluminio +
    beneficiamento +
    acessorios +
    soma(
      (i) =>
        i.valores.acessorioExtra +
        i.valores.vidros +
        i.valores.maoObraFabricacao +
        i.valores.maoObraInstalacao,
    ) +
    ap.valorPorMetro;
  const lucro = valorVenda - custos - ipi - icms;
  const m2 = soma((i) => (i.largura / 1000) * (i.altura / 1000) * i.quantidade);
  const pesoLiquido = calculo.pesos.total;
  const pesoBruto = ap.pesosBrutos.total;

  return {
    config,
    descricao:
      metodo === 8 || metodo === 9 || metodo === 0
        ? `${NOME_METODO[metodo]} de ${valor}%`
        : `${valor}${[3, 6].includes(metodo) ? '%' : ''} · ${NOME_METODO[metodo]}`,
    fatores: {
      perda: r2(perda),
      perdaBeneficiado: r2(perdaBen),
      acessorios: r2(perdaAcess),
    },
    itens,
    resumo: {
      valorVenda,
      aluminio: r2(aluminio),
      beneficiamento: r2(beneficiamento),
      acessorios: r2(acessorios),
      acessorioExtra: r2(soma((i) => i.valores.acessorioExtra)),
      vidros: r2(soma((i) => i.valores.vidros)),
      porMetro: ap.valorPorMetro,
      maoObraFabricacao: r2(soma((i) => i.valores.maoObraFabricacao)),
      maoObraInstalacao: r2(soma((i) => i.valores.maoObraInstalacao)),
      ipi: r2(ipi),
      icms: r2(icms),
      lucro: r2(lucro),
      percentualLucro: valorVenda ? r2((lucro / valorVenda) * 100) : 0,
      pesoLiquido: r3(pesoLiquido),
      pesoBruto: r3(pesoBruto),
      m2: r3(m2),
      precoKg: pesoBruto ? r2(valorVenda / pesoBruto) : 0,
      valorM2: m2 ? r2(valorVenda / m2) : 0,
      pesoM2Liquido: m2 ? r3(pesoLiquido / m2) : 0,
      pesoM2Bruto: m2 ? r3(pesoBruto / m2) : 0,
    },
  };
}

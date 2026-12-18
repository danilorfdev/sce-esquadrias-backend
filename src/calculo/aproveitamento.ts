/**
 * Aproveitamento de barras (ARQCORT.C01 do SCE antigo).
 *
 * Por obra, cor e perfil, os cortes sao atendidos das maiores medidas para as menores:
 * 1. primeiro pelas sobras ja geradas (a menor sobra que comporta o corte);
 * 2. depois por barras novas, com o comprimento do cadastro menos o desconto da barra
 *    (ponta perdida na anodizacao).
 * O peso bruto (barras novas) fica com o item que abriu a barra; cada sobra vira estoque
 * para os cortes seguintes. Corte maior que a barra e feito em emenda (varias barras por peca).
 */

export type CategoriaBruto =
  | 'solidoNatural'
  | 'solidoBeneficiado'
  | 'tubularNatural'
  | 'tubularBeneficiado'
  | 'ventilado';

export interface CortePerfil {
  itemId: number;
  item: number;
  materialId: number;
  codigo: string;
  descricao: string;
  cor: string;
  /** Medida de corte em mm (ja com o desconto da serra). */
  medida: number;
  quantidade: number;
  angulo: string | null;
  comprimentoBarraMm: number;
  pesoMetroKg: number;
  categoria: CategoriaBruto;
  /** Perfil vendido por metro (tipo P): entra no preco por metro de barra. */
  valorMetro: number;
}

export interface OpcoesAproveitamento {
  /** mm descontados de cada barra nova (DESCONTO_ANOD). */
  descontoBarra: number;
  /** % somado ao peso (PERCENT_PESO). */
  acrescimoPeso: number;
}

/** Uma linha do plano de corte (ORICORTE): de onde saiu o corte. */
export interface LinhaPlano {
  item: number;
  medida: number;
  angulo: string | null;
  /** "barra" (nova) ou "sobra". */
  origem: 'barra' | 'sobra';
  /** Comprimento da barra ou da sobra usada (mm). */
  comprimento: number;
  barras: number;
  cortesPorBarra: number;
  sobraMm: number;
}

export interface GrupoAproveitamento {
  materialId: number;
  codigo: string;
  descricao: string;
  cor: string;
  categoria: CategoriaBruto;
  comprimentoBarraMm: number;
  /** Comprimento util (barra menos o desconto). */
  comprimentoUtilMm: number;
  barras: number;
  pesoLiquido: number;
  pesoBruto: number;
  /** Sobras que ficaram no fim (medida em mm e quantidade). */
  sobras: { medida: number; quantidade: number }[];
  pesoSobras: number;
  /** % de perda: (bruto - liquido) / bruto. */
  perda: number;
  plano: LinhaPlano[];
  /** Barras novas abertas por cada item (o peso bruto fica com ele). */
  barrasPorItem: { item: number; barras: number; pesoBruto: number }[];
}

export interface BrutoItem {
  pesos: Record<CategoriaBruto, number> & { total: number };
  /** Metros de barra de perfis vendidos por metro (tipo P) e o valor. */
  metrosPorMetro: number;
  valorPorMetro: number;
}

export interface ResultadoAproveitamento {
  grupos: GrupoAproveitamento[];
  porItem: Map<number, BrutoItem>;
}

const r3 = (n: number) => Math.round(n * 1000) / 1000;
const r2 = (n: number) => Math.round(n * 100) / 100;
/** Evita 2999.9999 por causa de decimais. */
const piso = (n: number) => Math.floor(n + 1e-9);

export const brutoVazio = (): BrutoItem => ({
  pesos: {
    solidoNatural: 0,
    solidoBeneficiado: 0,
    tubularNatural: 0,
    tubularBeneficiado: 0,
    ventilado: 0,
    total: 0,
  },
  metrosPorMetro: 0,
  valorPorMetro: 0,
});

interface Sobra {
  medida: number;
  quantidade: number;
}

/**
 * Atende uma lista de cortes do mesmo perfil e cor com barras de `comprimentoUtil` mm.
 * Devolve as barras novas por item, as sobras finais e o plano.
 */
export function cortarBarras(
  cortes: {
    item: number;
    itemId: number;
    medida: number;
    quantidade: number;
    angulo: string | null;
  }[],
  comprimentoUtil: number,
): {
  barrasPorItem: Map<number, number>;
  barras: number;
  sobras: Sobra[];
  plano: LinhaPlano[];
} {
  const sobras: Sobra[] = [];
  const plano: LinhaPlano[] = [];
  const barrasPorItem = new Map<number, number>();
  let barras = 0;

  const guardarSobra = (medida: number, quantidade: number) => {
    const m = r2(medida);
    if (m <= 0 || quantidade <= 0) return;
    const s = sobras.find((x) => x.medida === m);
    if (s) s.quantidade += quantidade;
    else sobras.push({ medida: m, quantidade });
    sobras.sort((a, b) => a.medida - b.medida);
  };

  // Maiores medidas primeiro; na mesma medida, pela ordem dos itens.
  const ordem = [...cortes]
    .filter((c) => c.quantidade > 0 && c.medida > 0)
    .sort((a, b) => b.medida - a.medida || a.item - b.item);

  for (const c of ordem) {
    const m = c.medida;
    let saldo = c.quantidade;

    // 1. Sobras: da menor que comporta o corte para a maior.
    for (const s of [...sobras]) {
      if (saldo <= 0) break;
      if (s.medida < m || s.quantidade <= 0) continue;
      const k = piso(s.medida / m);
      const usadas = Math.min(Math.ceil(saldo / k), s.quantidade);
      const cheias = Math.min(piso(saldo / k), usadas);
      const cortados = Math.min(saldo, usadas * k);
      s.quantidade -= usadas;
      if (s.quantidade === 0) sobras.splice(sobras.indexOf(s), 1);
      if (cheias > 0) {
        plano.push({
          item: c.item,
          medida: m,
          angulo: c.angulo,
          origem: 'sobra',
          comprimento: s.medida,
          barras: cheias,
          cortesPorBarra: k,
          sobraMm: r2(s.medida - k * m),
        });
        guardarSobra(s.medida - k * m, cheias);
      }
      if (usadas > cheias) {
        const resto = cortados - cheias * k;
        plano.push({
          item: c.item,
          medida: m,
          angulo: c.angulo,
          origem: 'sobra',
          comprimento: s.medida,
          barras: 1,
          cortesPorBarra: resto,
          sobraMm: r2(s.medida - resto * m),
        });
        guardarSobra(s.medida - resto * m, 1);
      }
      saldo -= cortados;
    }
    if (saldo <= 0) continue;

    // 2. Barras novas.
    const L = comprimentoUtil;
    let novas = 0;
    const k = piso(L / m);
    if (k >= 1) {
      const cheias = piso(saldo / k);
      const resto = saldo - cheias * k;
      if (cheias > 0) {
        plano.push({
          item: c.item,
          medida: m,
          angulo: c.angulo,
          origem: 'barra',
          comprimento: L,
          barras: cheias,
          cortesPorBarra: k,
          sobraMm: r2(L - k * m),
        });
        guardarSobra(L - k * m, cheias);
      }
      if (resto > 0) {
        plano.push({
          item: c.item,
          medida: m,
          angulo: c.angulo,
          origem: 'barra',
          comprimento: L,
          barras: 1,
          cortesPorBarra: resto,
          sobraMm: r2(L - resto * m),
        });
        guardarSobra(L - resto * m, 1);
      }
      novas = cheias + (resto > 0 ? 1 : 0);
    } else {
      // Emenda: a peca sai de varias barras (como o SCE antigo: cada barra rende m / p).
      const p = Math.ceil(m / L);
      novas = p * saldo;
      plano.push({
        item: c.item,
        medida: m,
        angulo: c.angulo,
        origem: 'barra',
        comprimento: L,
        barras: novas,
        cortesPorBarra: 1,
        sobraMm: r2(L - m / p),
      });
      guardarSobra(L - m / p, novas);
    }
    barras += novas;
    barrasPorItem.set(c.itemId, (barrasPorItem.get(c.itemId) ?? 0) + novas);
  }
  return { barrasPorItem, barras, sobras, plano };
}

/** Aproveitamento da obra inteira: agrupa por perfil e cor e reparte o peso bruto pelos itens. */
export function aproveitar(
  cortes: CortePerfil[],
  opcoes: OpcoesAproveitamento,
): ResultadoAproveitamento {
  const acrescimo = 1 + opcoes.acrescimoPeso / 100;
  const grupos = new Map<string, CortePerfil[]>();
  for (const c of cortes) {
    const chave = `${c.materialId}|${c.cor}`;
    grupos.set(chave, [...(grupos.get(chave) ?? []), c]);
  }

  const porItem = new Map<number, BrutoItem>();
  const resultado: GrupoAproveitamento[] = [];
  for (const lista of grupos.values()) {
    const base = lista[0];
    const util = Math.max(1, base.comprimentoBarraMm - opcoes.descontoBarra);
    const r = cortarBarras(lista, util);
    const pesoBarra = (util / 1000) * base.pesoMetroKg * acrescimo;

    for (const [itemId, n] of r.barrasPorItem) {
      const b = porItem.get(itemId) ?? brutoVazio();
      b.pesos[base.categoria] += n * pesoBarra;
      b.pesos.total += n * pesoBarra;
      if (base.valorMetro > 0) {
        b.metrosPorMetro += (n * util) / 1000;
        b.valorPorMetro += ((n * util) / 1000) * base.valorMetro;
      }
      porItem.set(itemId, b);
    }

    const pesoLiquido = lista.reduce(
      (t, c) =>
        t + (c.medida / 1000) * c.pesoMetroKg * c.quantidade * acrescimo,
      0,
    );
    const pesoBruto = r.barras * pesoBarra;
    const pesoSobras = r.sobras.reduce(
      (t, s) =>
        t + (s.medida / 1000) * base.pesoMetroKg * s.quantidade * acrescimo,
      0,
    );
    resultado.push({
      materialId: base.materialId,
      codigo: base.codigo,
      descricao: base.descricao,
      cor: base.cor,
      categoria: base.categoria,
      comprimentoBarraMm: base.comprimentoBarraMm,
      comprimentoUtilMm: util,
      barras: r.barras,
      pesoLiquido: r3(pesoLiquido),
      pesoBruto: r3(pesoBruto),
      sobras: [...r.sobras].sort((a, b) => b.medida - a.medida),
      pesoSobras: r3(pesoSobras),
      perda:
        pesoBruto > 0 ? r2(((pesoBruto - pesoLiquido) / pesoBruto) * 100) : 0,
      plano: r.plano,
      barrasPorItem: [...r.barrasPorItem]
        .map(([itemId, barras]) => ({
          item: lista.find((c) => c.itemId === itemId)?.item ?? 0,
          barras,
          pesoBruto: r3(barras * pesoBarra),
        }))
        .sort((a, b) => a.item - b.item),
    });
  }

  for (const b of porItem.values()) {
    for (const k of Object.keys(b.pesos) as (keyof BrutoItem['pesos'])[])
      b.pesos[k] = r3(b.pesos[k]);
    b.metrosPorMetro = r3(b.metrosPorMetro);
    b.valorPorMetro = r2(b.valorPorMetro);
  }
  resultado.sort(
    (a, b) => a.codigo.localeCompare(b.codigo) || a.cor.localeCompare(b.cor),
  );
  return { grupos: resultado, porItem };
}

/**
 * Otimizacao com barras especiais (OTIMIESP): para os perfis com peso liquido a partir de
 * `pesoMinimo`, simula comprimentos de `de` ate `ate` mm, de `intervalo` em `intervalo`.
 */
export function simularBarrasEspeciais(
  cortes: CortePerfil[],
  grupos: GrupoAproveitamento[],
  opcoes: OpcoesAproveitamento & {
    pesoMinimo: number;
    de: number;
    ate: number;
    intervalo: number;
  },
): {
  codigo: string;
  cor: string;
  pesoLiquido: number;
  opcoes: {
    comprimentoMm: number;
    barras: number;
    pesoBruto: number;
    perda: number;
  }[];
}[] {
  if (opcoes.de <= 0 || opcoes.ate < opcoes.de || opcoes.intervalo <= 0)
    return [];
  const acrescimo = 1 + opcoes.acrescimoPeso / 100;
  return grupos
    .filter((g) => g.pesoLiquido >= opcoes.pesoMinimo)
    .map((g) => {
      const lista = cortes.filter(
        (c) => c.materialId === g.materialId && c.cor === g.cor,
      );
      const pesoMetro = lista[0]?.pesoMetroKg ?? 0;
      const linhas: {
        comprimentoMm: number;
        barras: number;
        pesoBruto: number;
        perda: number;
      }[] = [];
      for (
        let comp = opcoes.de;
        comp <= opcoes.ate && linhas.length < 200;
        comp += opcoes.intervalo
      ) {
        const util = Math.max(1, comp - opcoes.descontoBarra);
        const { barras } = cortarBarras(lista, util);
        const pesoBruto = barras * (util / 1000) * pesoMetro * acrescimo;
        linhas.push({
          comprimentoMm: comp,
          barras,
          pesoBruto: r3(pesoBruto),
          perda:
            pesoBruto > 0
              ? r2(((pesoBruto - g.pesoLiquido) / pesoBruto) * 100)
              : 0,
        });
      }
      return {
        codigo: g.codigo,
        cor: g.cor,
        pesoLiquido: g.pesoLiquido,
        opcoes: linhas,
      };
    });
}

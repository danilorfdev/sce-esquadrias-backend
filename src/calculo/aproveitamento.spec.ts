import { aproveitar, cortarBarras, CortePerfil } from './aproveitamento';

const corte = (
  item: number,
  medida: number,
  quantidade: number,
): CortePerfil => ({
  itemId: item,
  item: item * 10,
  materialId: 1,
  codigo: 'P1',
  descricao: 'Marco',
  cor: 'PRETO',
  medida,
  quantidade,
  angulo: '90/90',
  comprimentoBarraMm: 6000,
  pesoMetroKg: 1,
  categoria: 'solidoBeneficiado',
  valorMetro: 0,
});

describe('aproveitamento de barras', () => {
  it('encaixa cortes inteiros numa barra', () => {
    const r = cortarBarras(
      [{ item: 10, itemId: 1, medida: 2000, quantidade: 3, angulo: null }],
      6000,
    );
    expect(r.barras).toBe(1);
    expect(r.sobras).toEqual([]);
  });

  it('usa a sobra antes de abrir barra nova e o bruto fica com quem abriu', () => {
    const r = aproveitar([corte(1, 2500, 2), corte(2, 900, 2)], {
      descontoBarra: 0,
      acrescimoPeso: 0,
    });
    const g = r.grupos[0];
    expect(g.barras).toBe(2);
    // Item 1 abre 1 barra (2 x 2500, sobra 1000); item 2 usa a sobra de 1000 e abre outra barra.
    expect(r.porItem.get(1)!.pesos.total).toBe(6);
    expect(r.porItem.get(2)!.pesos.total).toBe(6);
    expect(g.sobras).toEqual([
      { medida: 5100, quantidade: 1 },
      { medida: 100, quantidade: 1 },
    ]);
    expect(g.pesoLiquido).toBe(6.8);
    expect(g.pesoBruto).toBe(12);
    expect(g.plano.map((p) => p.origem)).toEqual(['barra', 'sobra', 'barra']);
  });

  it('desconta a ponta da barra e aplica o acréscimo de peso', () => {
    const r = aproveitar([corte(1, 2990, 2)], {
      descontoBarra: 20,
      acrescimoPeso: 10,
    });
    expect(r.grupos[0].comprimentoUtilMm).toBe(5980);
    expect(r.grupos[0].barras).toBe(1);
    expect(r.porItem.get(1)!.pesos.solidoBeneficiado).toBeCloseTo(
      5.98 * 1.1,
      3,
    );
  });

  it('corte maior que a barra vira emenda', () => {
    const r = cortarBarras(
      [{ item: 10, itemId: 1, medida: 7000, quantidade: 3, angulo: null }],
      6000,
    );
    expect(r.barras).toBe(6);
  });

  it('cortes que não cabem numa barra abrem as barras necessárias', () => {
    const r = cortarBarras(
      [{ item: 10, itemId: 1, medida: 1900, quantidade: 7, angulo: null }],
      6000,
    );
    // 3 por barra: 2 cheias + 1 com um corte.
    expect(r.barras).toBe(3);
    expect(r.sobras).toEqual([
      { medida: 300, quantidade: 2 },
      { medida: 4100, quantidade: 1 },
    ]);
  });
});

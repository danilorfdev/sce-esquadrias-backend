import type { ResultadoObra } from './calculo.service';
import { ConfigPreco, erroConfigPreco, formarPreco } from './preco';

const pesos = (total: number, ben = 0) => ({
  solidoNatural: total - ben,
  solidoBeneficiado: ben,
  tubularNatural: 0,
  tubularBeneficiado: 0,
  ventilado: 0,
  total,
});
const valores = {
  aluminio: 1000,
  beneficiamento: 100,
  acessorios: 200,
  acessorioExtra: 50,
  vidros: 300,
  maoObraFabricacao: 40,
  maoObraInstalacao: 60,
  total: 1750,
};

// Um item de 100 kg liquidos (50 beneficiados); as barras deram 120 kg (60 beneficiados).
const calculo = {
  itens: [
    {
      itemId: 1,
      numero: 10,
      tipo: 'J01',
      esquadria: 'JC2',
      descricao: 'Janela',
      quantidade: 2,
      largura: 1000,
      altura: 1000,
      calcula: true,
      pesos: pesos(100, 50),
      valores,
      pesosBrutos: pesos(120, 60),
      valorPorMetro: 0,
    },
  ],
  acessorios: [{ quantidade: 10, porEmbalagem: 4, embalagens: 3, valor: 200 }],
  pesos: pesos(100, 50),
  valores,
  aproveitamento: {
    pesosBrutos: pesos(120, 60),
    valorAluminioBruto: 1200,
    valorBeneficiamentoBruto: 120,
    valorPorMetro: 0,
  },
} as unknown as ResultadoObra;

const preco = (
  c: Partial<ConfigPreco>,
  taxas = { icmsVenda: 0, ipiVenda: 0 },
) =>
  formarPreco(
    calculo,
    {
      metodo: 1,
      valor: 0,
      valorAcessorios: 0,
      arredondarAcessorios: false,
      arredondarValor: false,
      ...c,
    },
    taxas,
  ).itens[0].valorVenda;

describe('formação de preço', () => {
  it('métodos por R$/kg', () => {
    expect(preco({ metodo: 1, valor: 10 })).toBe(1000);
    expect(preco({ metodo: 2, valor: 10 })).toBe(1200); // perda de 20%
    expect(preco({ metodo: 4, valor: 10 })).toBe(1000 + 200 + 50 + 300);
    expect(preco({ metodo: 5, valor: 10, valorAcessorios: 2 })).toBe(
      1000 + (200 + 50) * 2 + 300,
    );
  });

  it('% sobre os custos com ICMS e IPI por dentro', () => {
    const t = { icmsVenda: 18, ipiVenda: 5 };
    const custo6 = (1000 + 200 + 100 + 50 + 300 + 100 * 1.2) * 1.3;
    expect(preco({ metodo: 6, valor: 30 }, t)).toBeCloseTo(
      custo6 / 0.82 / 0.95,
      2,
    );
    const custo3 = (1000 * 1.2 + 200 + 100 + 50 + 300 + 100 * 1.2) * 1.3;
    expect(preco({ metodo: 3, valor: 30 }, t)).toBeCloseTo(
      custo3 / 0.82 / 0.95,
      2,
    );
  });

  it('matéria-prima + lucro, com o fator das embalagens de acessórios', () => {
    // 3 embalagens de 4 = 12 unidades para 10 usadas: acessórios 20% mais caros.
    const materia = 1000 * 1.2 + 200 * 1.2 + 50 + 300 + 100 * 1.2;
    expect(
      preco({ metodo: 8, valor: 50, arredondarAcessorios: true }),
    ).toBeCloseTo(materia * 1.5, 2);
    expect(
      preco({ metodo: 0, valor: 50, arredondarAcessorios: true }),
    ).toBeCloseTo((materia + 100) * 1.5, 2);
    expect(
      preco(
        { metodo: 9, valor: 50, arredondarAcessorios: true },
        { icmsVenda: 10, ipiVenda: 0 },
      ),
    ).toBeCloseTo(((materia + 100) / 0.9) * 1.5, 2);
  });

  it('arredonda o valor e valida a escolha', () => {
    expect(preco({ metodo: 1, valor: 10.0077, arredondarValor: true })).toBe(
      1000,
    );
    expect(erroConfigPreco({ metodo: 1, valor: 0 } as ConfigPreco)).toContain(
      'valor',
    );
    expect(erroConfigPreco({ metodo: 8, valor: 0 } as ConfigPreco)).toBeNull();
    expect(
      erroConfigPreco({ metodo: 7, valor: 1 } as unknown as ConfigPreco),
    ).toContain('inválido');
  });
});

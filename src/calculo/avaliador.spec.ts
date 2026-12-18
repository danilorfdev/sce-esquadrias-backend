import {
  arredondarQuantidade,
  avaliar,
  avaliarNumero,
  condicaoVerdadeira,
  ErroExpressao,
  parentesesSemFechar,
  valorConstante,
} from './avaliador';

const vars = {
  L: 1200,
  H: 2100,
  M: 2,
  N: 1,
  O: 1025,
  P: 'PUX',
  Q: 10,
  R: 0,
  EV: 6,
  AN: 4,
  C: 0,
};

describe('avaliador', () => {
  it('contas das fórmulas do SCE antigo', () => {
    expect(avaliarNumero('L-26', vars)).toBe(1174);
    expect(avaliarNumero('(L-116)/2', vars)).toBe(542);
    expect(avaliarNumero('(N*(2*H))+(L-5)', vars)).toBe(5395);
    expect(avaliarNumero('(((L+H)*2)/500)+2', vars)).toBeCloseTo(15.2);
    expect(avaliarNumero('-L+2*3', vars)).toBe(-1194);
    expect(avaliarNumero('', vars)).toBe(0);
    expect(avaliarNumero('', vars, 1)).toBe(1);
  });

  it('condições com comparação, & e texto', () => {
    expect(condicaoVerdadeira('Q=10', vars)).toBe(true);
    expect(condicaoVerdadeira('Q=20', vars)).toBe(false);
    expect(condicaoVerdadeira('H>=1601 & H<=2600', vars)).toBe(true);
    expect(condicaoVerdadeira('EV<=5', vars)).toBe(false);
    expect(condicaoVerdadeira('Q=20 & EV>=5', vars)).toBe(false);
    expect(condicaoVerdadeira('O#45', vars)).toBe(true);
    expect(condicaoVerdadeira('AN=4', vars)).toBe(true);
    expect(condicaoVerdadeira('P=PUX', vars)).toBe(true);
    expect(condicaoVerdadeira('H-Q<=2200', vars)).toBe(true);
    expect(condicaoVerdadeira('Q>=1 $ R=995', vars)).toBe(false);
    expect(condicaoVerdadeira('Q=5 | R=0', vars)).toBe(true);
    expect(condicaoVerdadeira('', vars)).toBe(true);
    expect(condicaoVerdadeira('((((L*H)/1000000)*(2.5*EV)/2)<=80', vars)).toBe(
      true,
    );
  });

  it('erros: parênteses, divisão por zero, caractere estranho', () => {
    // Faltou fechar no fim: o SCE antigo fechava sozinho.
    expect(avaliarNumero('(L-26', vars)).toBe(1174);
    expect(parentesesSemFechar('((((L*H)/1000000)*(2.5*EV)/2)<=80')).toBe(1);
    expect(() => avaliar('L-26)', vars)).toThrow('parênteses');
    expect(() => avaliar('L/C', vars)).toThrow('divisão por zero');
    expect(() => avaliar('L;2', vars)).toThrow(ErroExpressao);
  });

  it('constante do item: conta ou texto', () => {
    expect(valorConstante('H/3', vars)).toBe(700);
    expect(valorConstante('1025', vars)).toBe(1025);
    expect(valorConstante('PUX', vars)).toBe('PUX');
    expect(valorConstante('', vars)).toBe(0);
  });

  it('quantidade com fração arredonda para cima', () => {
    expect(arredondarQuantidade(2)).toBe(2);
    expect(arredondarQuantidade(2.004)).toBe(2);
    expect(arredondarQuantidade(2.01)).toBe(3);
    expect(arredondarQuantidade(15.2)).toBe(16);
  });
});

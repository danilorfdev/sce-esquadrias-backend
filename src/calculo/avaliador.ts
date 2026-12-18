/**
 * Avaliador das expressoes dos modelos de esquadria (quantidade, formulas, condicoes e constantes),
 * no lugar do exec_expr do SCE antigo.
 *
 * - Numeros, + - * / e parenteses, com a precedencia de sempre.
 * - Comparacoes: =  #  (diferente)  <  >  <=  >=  (e <> como diferente). Resultado 1 ou 0.
 * - Logica: & (e), | (ou). O $ aparece uma vez no SCE antigo e e tratado como "e".
 * - Variaveis: L, H, A..Z, M, N, O, P, Q, R, EV (espessura do vidro), FO e AN (faixa da cor).
 *   Variavel sem valor vale 0. Palavra que nao e variavel vira texto ("P=PUX" compara texto).
 */
export type Valor = number | string;
export type Variaveis = Record<string, Valor | null | undefined>;

export class ErroExpressao extends Error {}

type Token =
  | { tipo: 'num'; valor: number }
  | { tipo: 'nome'; valor: string }
  | { tipo: 'op'; valor: string };

const OPERADORES = [
  '<=',
  '>=',
  '<>',
  '=',
  '#',
  '<',
  '>',
  '+',
  '-',
  '*',
  '/',
  '(',
  ')',
  '&',
  '|',
  '$',
];

function tokens(texto: string): Token[] {
  const lista: Token[] = [];
  let i = 0;
  while (i < texto.length) {
    const c = texto[i];
    if (/\s/.test(c)) {
      i++;
      continue;
    }
    const num = /^(\d+(\.\d*)?|\.\d+)/.exec(texto.slice(i));
    if (num) {
      lista.push({ tipo: 'num', valor: Number(num[0]) });
      i += num[0].length;
      continue;
    }
    const nome = /^[A-Za-z_][A-Za-z0-9_]*/.exec(texto.slice(i));
    if (nome) {
      lista.push({ tipo: 'nome', valor: nome[0].toUpperCase() });
      i += nome[0].length;
      continue;
    }
    const op = OPERADORES.find((o) => texto.startsWith(o, i));
    if (!op) throw new ErroExpressao(`caractere inválido "${c}"`);
    lista.push({
      tipo: 'op',
      valor: op === '$' ? '&' : op === '<>' ? '#' : op,
    });
    i += op.length;
  }
  return lista;
}

const numero = (v: Valor): number => {
  if (typeof v === 'number') return v;
  const n = Number(v);
  return Number.isFinite(n) && v.trim() !== '' ? n : 0;
};
const verdade = (v: Valor): boolean =>
  typeof v === 'number' ? v !== 0 : v.trim() !== '';

function comparar(op: string, a: Valor, b: Valor): boolean {
  // Texto contra texto (ou numero que nao e numero) compara como texto, em maiusculas.
  const comoTexto =
    (typeof a === 'string' && !Number.isFinite(Number(a))) ||
    (typeof b === 'string' && !Number.isFinite(Number(b)));
  if (comoTexto) {
    const x = String(a).trim().toUpperCase();
    const y = String(b).trim().toUpperCase();
    switch (op) {
      case '=':
        return x === y;
      case '#':
        return x !== y;
      case '<':
        return x < y;
      case '>':
        return x > y;
      case '<=':
        return x <= y;
      default:
        return x >= y;
    }
  }
  const x = numero(a);
  const y = numero(b);
  // Tolerancia para contas como 0.1+0.2.
  const igual = Math.abs(x - y) < 1e-9;
  switch (op) {
    case '=':
      return igual;
    case '#':
      return !igual;
    case '<':
      return x < y && !igual;
    case '>':
      return x > y && !igual;
    case '<=':
      return x < y || igual;
    default:
      return x > y || igual;
  }
}

class Leitor {
  private pos = 0;
  constructor(
    private readonly lista: Token[],
    private readonly vars: Variaveis,
  ) {}

  ler(): Valor {
    if (!this.lista.length) return 0;
    const v = this.ou();
    if (this.pos < this.lista.length) {
      const t = this.lista[this.pos];
      throw new ErroExpressao(
        t.tipo === 'op' && t.valor === ')'
          ? 'erro na abertura e fechamento de parênteses'
          : `sobrou "${String(t.valor)}" no fim`,
      );
    }
    return v;
  }

  private olha(op: string): boolean {
    const t = this.lista[this.pos];
    return t?.tipo === 'op' && t.valor === op;
  }

  private ou(): Valor {
    let v = this.e();
    while (this.olha('|')) {
      this.pos++;
      const d = this.e();
      v = verdade(v) || verdade(d) ? 1 : 0;
    }
    return v;
  }

  private e(): Valor {
    let v = this.comparacao();
    while (this.olha('&')) {
      this.pos++;
      const d = this.comparacao();
      v = verdade(v) && verdade(d) ? 1 : 0;
    }
    return v;
  }

  private comparacao(): Valor {
    let v = this.soma();
    for (;;) {
      const op = ['<=', '>=', '=', '#', '<', '>'].find((o) => this.olha(o));
      if (!op) return v;
      this.pos++;
      v = comparar(op, v, this.soma()) ? 1 : 0;
    }
  }

  private soma(): Valor {
    let v = this.produto();
    while (this.olha('+') || this.olha('-')) {
      const op = (this.lista[this.pos++] as { valor: string }).valor;
      const d = this.produto();
      v = op === '+' ? numero(v) + numero(d) : numero(v) - numero(d);
    }
    return v;
  }

  private produto(): Valor {
    let v = this.unario();
    while (this.olha('*') || this.olha('/')) {
      const op = (this.lista[this.pos++] as { valor: string }).valor;
      const d = numero(this.unario());
      if (op === '/' && d === 0) throw new ErroExpressao('divisão por zero');
      v = op === '*' ? numero(v) * d : numero(v) / d;
    }
    return v;
  }

  private unario(): Valor {
    if (this.olha('-')) {
      this.pos++;
      return -numero(this.unario());
    }
    if (this.olha('+')) {
      this.pos++;
      return numero(this.unario());
    }
    return this.primario();
  }

  private primario(): Valor {
    const t = this.lista[this.pos];
    if (!t) throw new ErroExpressao('expressão incompleta');
    this.pos++;
    if (t.tipo === 'num') return t.valor;
    if (t.tipo === 'nome') {
      if (t.valor in this.vars) return this.vars[t.valor] ?? 0;
      // Uma letra so e variavel sem valor; palavra e texto (ex.: P=PUX).
      return t.valor.length === 1 ? 0 : t.valor;
    }
    if (t.valor === '(') {
      const v = this.ou();
      if (!this.olha(')'))
        throw new ErroExpressao('erro na abertura e fechamento de parênteses');
      this.pos++;
      return v;
    }
    throw new ErroExpressao(`"${t.valor}" fora do lugar`);
  }
}

/**
 * Parenteses abertos que ninguem fechou ate o fim da expressao. O SCE antigo calculava assim mesmo
 * (como se fechasse no fim): ha 200+ condicoes antigas desse jeito.
 */
export function parentesesSemFechar(texto: string | null | undefined): number {
  let abertos = 0;
  for (const c of texto ?? '') {
    if (c === '(') abertos++;
    else if (c === ')') abertos = Math.max(0, abertos - 1);
  }
  return abertos;
}

/** Valor da expressao. Vazia vale `vazia` (0 por padrao). Lanca ErroExpressao. */
export function avaliar(
  texto: string | null | undefined,
  vars: Variaveis,
  vazia: Valor = 0,
): Valor {
  if (!texto || !texto.trim()) return vazia;
  const completo = texto + ')'.repeat(parentesesSemFechar(texto));
  return new Leitor(tokens(completo), vars).ler();
}

/** Valor numerico (texto vira 0). */
export function avaliarNumero(
  texto: string | null | undefined,
  vars: Variaveis,
  vazia = 0,
): number {
  return numero(avaliar(texto, vars, vazia));
}

/** Condicao: vazia e verdadeira. */
export function condicaoVerdadeira(
  texto: string | null | undefined,
  vars: Variaveis,
): boolean {
  return verdade(avaliar(texto, vars, 1));
}

/**
 * Constante O, P, Q ou R do item: o SCE antigo fazia O = exec_expr(O).
 * Se nao for uma conta valida (ex.: "PUX"), fica o texto.
 */
export function valorConstante(
  texto: string | null | undefined,
  vars: Variaveis,
): Valor {
  if (!texto || !texto.trim()) return 0;
  try {
    return avaliar(texto, vars);
  } catch {
    return texto.trim().toUpperCase();
  }
}

/** Arredonda para cima o que tiver fracao (a 2 casas), como o SCE antigo nas quantidades. */
export function arredondarQuantidade(valor: number): number {
  const centesimos = Math.round(valor * 100) / 100;
  return Number.isInteger(centesimos) ? centesimos : Math.floor(centesimos) + 1;
}

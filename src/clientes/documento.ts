/** Validacao dos digitos verificadores de CPF e CNPJ. Os valores chegam sem pontuacao. */

export function cpfValido(cpf: string): boolean {
  if (!/^\d{11}$/.test(cpf) || /^(\d)\1+$/.test(cpf)) return false;
  for (const posicao of [9, 10]) {
    let soma = 0;
    for (let i = 0; i < posicao; i++) {
      soma += Number(cpf[i]) * (posicao + 1 - i);
    }
    if (((soma * 10) % 11) % 10 !== Number(cpf[posicao])) return false;
  }
  return true;
}

/** Aceita o CNPJ alfanumerico, emitido pela Receita desde julho de 2026. */
export function cnpjValido(cnpj: string): boolean {
  if (!/^[0-9A-Z]{12}\d{2}$/.test(cnpj) || /^(.)\1+$/.test(cnpj)) return false;
  for (const posicao of [12, 13]) {
    let soma = 0;
    let peso = posicao - 7;
    for (let i = 0; i < posicao; i++) {
      // Letra vale o codigo ASCII menos 48, como define a Receita; digito vale ele mesmo.
      soma += (cnpj.charCodeAt(i) - 48) * peso;
      peso = peso === 2 ? 9 : peso - 1;
    }
    const resto = soma % 11;
    if ((resto < 2 ? 0 : 11 - resto) !== Number(cnpj[posicao])) return false;
  }
  return true;
}

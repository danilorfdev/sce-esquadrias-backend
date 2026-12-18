import { readFileSync } from 'node:fs';

/** Um registro do SCE antigo: nome do campo (como no .VAR) -> texto, ja sem espacos nas pontas. */
export type RegistroAntigo = Record<string, string>;

interface CampoVar {
  nome: string;
  inicio: number;
  tamanho: number;
}

/**
 * Le o layout dos campos de um arquivo .VAR do SCE antigo (ferramenta 4GL da LPA).
 * Cada campo ocupa 78 bytes: nome (ate o \0), mascara, tamanho (byte 70), tipo (72) e posicao 1-based (76).
 */
export function lerLayout(caminhoVar: string): CampoVar[] {
  const dados = readFileSync(caminhoVar);
  const campos: CampoVar[] = [];
  for (let i = 0; i + 78 <= dados.length; i += 78) {
    const r = dados.subarray(i, i + 78);
    const fim = r.indexOf(0);
    const nome = r
      .subarray(0, fim >= 0 && fim < 21 ? fim : 20)
      .toString('latin1')
      .trim()
      .replace(/[_\-:/ (]+$/, '');
    campos.push({
      nome,
      inicio: r.readUInt16LE(76) - 1,
      tamanho: r.readUInt16LE(70),
    });
  }
  return campos;
}

/**
 * Le todos os registros de um arquivo Btrieve (.BTR) de tamanho fixo.
 * Cabecalho (FCR): tamanho da pagina em 0x08, registro logico em 0x16, fisico em 0x18, total em 0x1C.
 * - Formato 5.x: pagina de dados tem o bit 0x8000 nos bytes 4-5 e os registros comecam no byte 6.
 * - Formato 6.x (assinatura "FC"): pagina de dados tem 0x44 no byte 1, numero logico nos bytes 2-3,
 *   contador de uso nos bytes 4-5 e registros a partir do byte 8. A mesma pagina logica pode ter
 *   copias antigas (shadow paging): vale a de maior contador.
 * No SCE todos os campos sao gravados como texto (numeros inclusive), em latin1.
 */
export function lerBtrieve(
  caminhoBtr: string,
  caminhoVar: string,
  /** Aceita contagem diferente do cabecalho (arquivos auxiliares com sobra de registros apagados). */
  tolerante = false,
): RegistroAntigo[] {
  const dados = readFileSync(caminhoBtr);
  const pagina = dados.readUInt16LE(0x08);
  const logico = dados.readUInt16LE(0x16);
  const fisico = dados.readUInt16LE(0x18);
  const total = dados.readUInt32LE(0x1c);
  const v6 = dados.toString('latin1', 0, 2) === 'FC';
  const campos = lerLayout(caminhoVar);

  // Inicio de cada pagina de dados que vale.
  const paginas: number[] = [];
  if (v6) {
    const maisNova = new Map<number, { inicio: number; uso: number }>();
    for (
      let inicio = pagina;
      inicio + pagina <= dados.length;
      inicio += pagina
    ) {
      if (dados[inicio + 1] !== 0x44) continue;
      const numero = dados.readUInt16LE(inicio + 2);
      const uso = dados.readUInt16LE(inicio + 4) & 0x7fff;
      const atual = maisNova.get(numero);
      if (!atual || uso > atual.uso) maisNova.set(numero, { inicio, uso });
    }
    paginas.push(...[...maisNova.values()].map((p) => p.inicio));
  } else {
    for (
      let inicio = pagina;
      inicio + pagina <= dados.length;
      inicio += pagina
    ) {
      if (dados.readUInt16LE(inicio + 4) & 0x8000) paginas.push(inicio);
    }
  }

  const cabecalhoPagina = v6 ? 8 : 6;
  const registros: RegistroAntigo[] = [];
  for (const inicioPagina of paginas) {
    for (
      let pos = inicioPagina + cabecalhoPagina;
      pos + fisico <= inicioPagina + pagina;
      pos += fisico
    ) {
      const bruto = dados.subarray(pos, pos + logico);
      // Registro apagado/livre: os primeiros bytes viram ponteiro (binario).
      if (bruto.subarray(0, 4).some((b) => b < 32 || b === 0xff)) continue;
      const registro: RegistroAntigo = {};
      for (const c of campos) {
        registro[c.nome] = bruto
          .subarray(c.inicio, c.inicio + c.tamanho)
          .toString('latin1')
          .replace(/\0/g, ' ')
          .trim();
      }
      registros.push(registro);
    }
  }
  if (!tolerante && registros.length !== total) {
    throw new Error(
      `${caminhoBtr}: o cabeçalho diz ${total} registros, mas foram lidos ${registros.length}`,
    );
  }
  return registros;
}

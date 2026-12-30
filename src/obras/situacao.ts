/** Andamento do orcamento da obra. O dashboard so conta o que ja foi enviado ao cliente. */
export const SITUACOES = [
  'elaboracao',
  'enviado',
  'aprovado',
  'recusado',
] as const;
export type Situacao = (typeof SITUACOES)[number];

/** Dia de hoje no Brasil (AAAA-MM-DD), qualquer que seja o fuso do servidor. */
export const hojeNoBrasil = (agora = new Date()): string =>
  agora.toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });

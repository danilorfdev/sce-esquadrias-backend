/** Uma linha do relatorio da importacao. */
export interface LinhaRelatorio {
  /** Chave no SCE antigo. */
  codigoAntigo: string;
  codigo: string;
  descricao: string;
  motivo: string;
}

export interface RelatorioEtapa {
  etapa: string;
  lidos: number;
  importados: LinhaRelatorio[];
  pulados: LinhaRelatorio[];
  recusados: LinhaRelatorio[];
  avisos: LinhaRelatorio[];
}

export const novaEtapa = (etapa: string, lidos: number): RelatorioEtapa => ({
  etapa,
  lidos,
  importados: [],
  pulados: [],
  recusados: [],
  avisos: [],
});

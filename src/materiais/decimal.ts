import type { ValueTransformer } from 'typeorm';

/** O Postgres devolve colunas decimal como texto. Aqui elas voltam como number. */
export const decimal: ValueTransformer = {
  to: (valor: number | null | undefined) => valor,
  from: (valor: string | number | null) =>
    valor === null || valor === undefined ? null : Number(valor),
};

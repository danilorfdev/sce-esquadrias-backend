/** O que o fornecedor vende. Os nomes para a tela ficam no front. */
export const CATEGORIAS_FORNECEDOR = [
  'perfis',
  'vidros',
  'ferragens',
  'acessorios',
  'servicos',
] as const;

export type CategoriaFornecedor = (typeof CATEGORIAS_FORNECEDOR)[number];

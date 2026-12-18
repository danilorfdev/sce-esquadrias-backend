/**
 * Grupos de material do SCE antigo (2 primeiros digitos do codigo no CADESTOQ).
 * O grupo decide quais dados extras o material tem e em qual classe do modelo de esquadria ele entra:
 * 01 perfil (classe AL e CM), 02 acessorio (AM, AI e CM), 03 vidro/chapa/ACM (CH).
 */
export const GRUPOS_MATERIAL = ['01', '02', '03'] as const;
export type GrupoMaterial = (typeof GRUPOS_MATERIAL)[number];

export const NOME_GRUPO: Record<GrupoMaterial, string> = {
  '01': 'Perfil',
  '02': 'Acessório',
  '03': 'Vidro/chapa',
};

/** Campo de detalhe que cada grupo exige. Os outros dois nao podem vir. */
export const DETALHE_DO_GRUPO = {
  '01': 'perfil',
  '02': 'acessorio',
  '03': 'chapa',
} as const satisfies Record<GrupoMaterial, string>;

export type CampoDetalhe = (typeof DETALHE_DO_GRUPO)[GrupoMaterial];

/**
 * Secao do perfil, que define o preco por kg usado no orcamento:
 * S solido, T tubular, V ventilado, P vendido por metro (valor do metro x barras).
 */
export const TIPOS_SECAO = ['S', 'T', 'V', 'P'] as const;
export type TipoSecao = (typeof TIPOS_SECAO)[number];

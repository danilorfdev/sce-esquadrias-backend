import type { GrupoMaterial } from '../materiais/grupos';

/**
 * Classes de componente da esquadria (sufixo do COD_ITEN_GRUPO no SCE antigo).
 * Cada classe aceita materiais de certos grupos e vira uma etapa da folha de corte.
 */
export const CLASSES = ['CM', 'AL', 'AM', 'AI', 'CH'] as const;
export type ClasseComponente = (typeof CLASSES)[number];

export const NOME_CLASSE: Record<ClasseComponente, string> = {
  CM: 'Contra marco e acessórios',
  AL: 'Alumínio',
  AM: 'Acessórios de montagem',
  AI: 'Acessórios de instalação',
  CH: 'Vidro / ACM',
};

/** Grupos de material aceitos em cada classe (ITENGRUP.C12 do SCE antigo). */
export const GRUPOS_DA_CLASSE: Record<ClasseComponente, GrupoMaterial[]> = {
  CM: ['01', '02'],
  AL: ['01'],
  AM: ['02'],
  AI: ['02'],
  CH: ['03'],
};

/** Medida a que a formula se refere: L largura, H altura, A..Z auxiliares, M e N modulos. */
export const USOS = [
  'L',
  'H',
  'A',
  'B',
  'C',
  'D',
  'E',
  'F',
  'G',
  'I',
  'J',
  'X',
  'Y',
  'Z',
  'M',
  'N',
];

/** Angulos oferecidos para perfil. O campo aceita outros (o SCE antigo tem alguns). */
export const ANGULOS = ['45/45', '90/90', '45/90', '90/45'];

/** Caracteres aceitos em quantidade, formulas e constantes (V_CARC_VALIDOS do SCE antigo). */
const VALIDOS = new Set(' ()1234567890.+-*/ABCDEFGIJXYZHLMNOPQR<>#='.split(''));

/** Mesma checagem do SCE antigo. null = expressao aceita (vazia tambem). */
export function erroNaExpressao(
  texto: string | null | undefined,
): string | null {
  if (!texto) return null;
  if ([...texto].some((c) => !VALIDOS.has(c)))
    return 'operador/variável inválido(s)';
  const abre = [...texto].filter((c) => c === '(').length;
  const fecha = [...texto].filter((c) => c === ')').length;
  if (abre !== fecha) return 'erro na abertura e fechamento de parênteses';
  return null;
}

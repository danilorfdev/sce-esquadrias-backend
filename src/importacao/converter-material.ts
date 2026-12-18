import type { CreateMaterialDto } from '../materiais/dto/create-material.dto';
import type { TipoSecao } from '../materiais/grupos';
import type { RegistroAntigo } from './btrieve';

export interface MaterialConvertido {
  /** GR_CODIGO_COMP do CADESTOQ. */
  codigoAntigo: string;
  dto: CreateMaterialDto;
  /** Dados estranhos que entram assim mesmo, para conferir depois. */
  avisos: string[];
}

const numero = (texto: string | undefined): number => {
  const n = Number((texto ?? '').trim());
  return Number.isFinite(n) ? n : 0;
};

/** "Peça" -> "PEÇA". O campo novo tem 10 caracteres. */
const unidade = (texto: string, padrao: string): string =>
  (texto || padrao).toUpperCase().slice(0, 10);

/**
 * Converte um registro do CADESTOQ (SCE antigo) no corpo de POST /materiais.
 * `codigosRepetidos`: codigos de perfil que existem com mais de um comprimento de barra.
 * Esses ganham o comprimento no codigo (CT023-6000), porque o codigo novo nao repete dentro do grupo.
 */
export function converterMaterial(
  r: RegistroAntigo,
  codigosRepetidos: Set<string>,
): MaterialConvertido {
  const grupo = r.COD_GRUPO as '01' | '02' | '03';
  const avisos: string[] = [];
  const base = {
    grupo,
    codigo: r.COD_ITEM.toUpperCase(),
    descricao: r.DESCRICAO.toUpperCase() || r.COD_ITEM.toUpperCase(),
    ipiPercentual: numero(r.IPI),
    ativo: true,
    fornecedores: [],
    equivalencias: [],
  };

  if (grupo === '01') {
    const comprimento = Math.round(numero(r.COMPRIMENTO));
    if (codigosRepetidos.has(r.COD_ITEM))
      base.codigo = `${base.codigo}-${comprimento}`;
    if (comprimento < 1000)
      avisos.push(`comprimento da barra de ${comprimento} mm`);
    const tipoSecao = (
      ['S', 'T', 'V', 'P'].includes(r.SOLIDO_TUBULAR) ? r.SOLIDO_TUBULAR : 'S'
    ) as TipoSecao;
    // No SCE antigo o perfil vendido por metro usava o VLR_PINTADO como valor do metro.
    const porMetro = tipoSecao === 'P';
    return {
      codigoAntigo: r.GR_CODIGO_COMP,
      avisos,
      dto: {
        ...base,
        unidade: unidade(r.UNIDADE, 'BARRA'),
        valorNatural: numero(r.VLR_NATURAL),
        perfil: {
          comprimentoBarraMm: comprimento,
          pesoMetroKg: numero(r.PESO_METRO),
          tipoSecao,
          beneficiavel: r.BENEFICIAMENTO !== 'N',
          valorAnodizado: numero(r.VLR_ANODIZADO),
          valorPintado: porMetro ? 0 : numero(r.VLR_PINTADO),
          valorMetro: porMetro ? numero(r.VLR_PINTADO) : 0,
        },
      },
    };
  }

  if (grupo === '02') {
    return {
      codigoAntigo: r.GR_CODIGO_COMP,
      avisos,
      dto: {
        ...base,
        unidade: unidade(r.UNIDADE, 'PEÇA'),
        valorNatural: numero(r.VLR_NATURAL),
        acessorio: {
          embalagem: r.EMBALAGEM
            ? r.EMBALAGEM.toUpperCase().slice(0, 20)
            : null,
          qtdEmbalagem: numero(r.QTD_EMBALAGEM) || 1,
          medidaEmMm: r.MED_MILIMETROS === 'S',
        },
      },
    };
  }

  const largura = Math.round(numero(r.LARGURA));
  const altura = Math.round(numero(r.ALTURA));
  if (largura > 6000 || altura > 6000)
    avisos.push(`chapa de ${largura} x ${altura} mm`);
  return {
    codigoAntigo: r.GR_CODIGO_COMP,
    avisos,
    dto: {
      ...base,
      unidade: unidade(r.UNIDADE, 'M2'),
      valorNatural: 0,
      chapa: {
        larguraMm: largura,
        alturaMm: altura,
        espessuraMm: numero(r.ESPESSURA),
        valorM2: numero(r.VAL_MEDIO),
        arredondamentoCm: Math.round(numero(r.ARREDONDAMENTO)) || 1,
        rotaciona: r.ROTACIONA === 'S',
      },
    },
  };
}

/** Codigos de perfil que aparecem com mais de um comprimento de barra. */
export function perfisRepetidos(registros: RegistroAntigo[]): Set<string> {
  const vistos = new Set<string>();
  const repetidos = new Set<string>();
  for (const r of registros) {
    if (r.COD_GRUPO !== '01') continue;
    if (vistos.has(r.COD_ITEM)) repetidos.add(r.COD_ITEM);
    vistos.add(r.COD_ITEM);
  }
  return repetidos;
}

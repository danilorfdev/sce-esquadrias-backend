import type { RegistroAntigo } from './btrieve';
import { converterMaterial, perfisRepetidos } from './converter-material';

const perfil = (
  codigo: string,
  comprimento: string,
  extra: RegistroAntigo = {},
): RegistroAntigo => ({
  COD_GRUPO: '01',
  COD_ITEM: codigo,
  GR_CODIGO_COMP: `01${codigo.padEnd(16)}${comprimento}`,
  DESCRICAO: 'Trilho superior',
  UNIDADE: 'Barra',
  COMPRIMENTO: comprimento,
  PESO_METRO: '1.024',
  SOLIDO_TUBULAR: 'T',
  BENEFICIAMENTO: 'S',
  VLR_NATURAL: '',
  VLR_ANODIZADO: '',
  VLR_PINTADO: '',
  IPI: '',
  ...extra,
});

describe('converterMaterial', () => {
  it('perfil: comprimento no código só quando o código se repete', () => {
    const registros = [
      perfil('CT023', '6000'),
      perfil('CT023', '3000'),
      perfil('SU024', '6000'),
    ];
    const repetidos = perfisRepetidos(registros);
    expect([...repetidos]).toEqual(['CT023']);

    const ct = converterMaterial(registros[1], repetidos);
    expect(ct.codigoAntigo).toBe('01CT023           3000');
    expect(ct.dto).toMatchObject({
      grupo: '01',
      codigo: 'CT023-3000',
      descricao: 'TRILHO SUPERIOR',
      unidade: 'BARRA',
      perfil: {
        comprimentoBarraMm: 3000,
        pesoMetroKg: 1.024,
        tipoSecao: 'T',
        beneficiavel: true,
      },
    });
    expect(converterMaterial(registros[2], repetidos).dto.codigo).toBe('SU024');
  });

  it('perfil vendido por metro usa o VLR_PINTADO como valor do metro', () => {
    const { dto } = converterMaterial(
      perfil('VZC001', '6000', { SOLIDO_TUBULAR: 'P', VLR_PINTADO: '35.500' }),
      new Set(),
    );
    expect(dto.perfil).toMatchObject({
      tipoSecao: 'P',
      valorMetro: 35.5,
      valorPintado: 0,
    });
  });

  it('acessório: embalagem vazia ou zerada vira 1 e medida em mm', () => {
    const { dto } = converterMaterial(
      {
        COD_GRUPO: '02',
        COD_ITEM: 'CON010',
        GR_CODIGO_COMP: '02CON010',
        DESCRICAO: 'Conexão allen',
        UNIDADE: 'Peça',
        VLR_NATURAL: '11.836',
        IPI: '5.00',
        EMBALAGEM: 'Peça',
        QTD_EMBALAGEM: '',
        MED_MILIMETROS: 'S',
      },
      new Set(),
    );
    expect(dto).toMatchObject({
      unidade: 'PEÇA',
      valorNatural: 11.836,
      ipiPercentual: 5,
      acessorio: { embalagem: 'PEÇA', qtdEmbalagem: 1, medidaEmMm: true },
    });
  });

  it('vidro: avisa chapa com medida estranha, mas converte', () => {
    const r = converterMaterial(
      {
        COD_GRUPO: '03',
        COD_ITEM: 'VLI08T',
        GR_CODIGO_COMP: '03VLI08T',
        DESCRICAO: 'Vidro liso incolor 8mm temperado',
        UNIDADE: '',
        LARGURA: '230822',
        ALTURA: '2200',
        ESPESSURA: '8.00',
        VAL_MEDIO: '166.790',
        ARREDONDAMENTO: '5',
        ROTACIONA: 'S',
        IPI: '',
      },
      new Set(),
    );
    expect(r.dto).toMatchObject({
      unidade: 'M2',
      valorNatural: 0,
      chapa: {
        larguraMm: 230822,
        alturaMm: 2200,
        espessuraMm: 8,
        valorM2: 166.79,
        arredondamentoCm: 5,
        rotaciona: true,
      },
    });
    expect(r.avisos).toEqual(['chapa de 230822 x 2200 mm']);
  });
});

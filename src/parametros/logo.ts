import { BadRequestException } from '@nestjs/common';

export const TAMANHO_MAXIMO_LOGO = 1024 * 1024;

/** O que o multer entrega em memoria (so o que e usado aqui). */
export interface ArquivoEnviado {
  buffer: Buffer;
}

/** Confere pelo conteudo, e nao pelo nome do arquivo, e devolve a data URL gravada no banco. */
export function logoParaDataUrl(arquivo: ArquivoEnviado | undefined): string {
  if (!arquivo) {
    throw new BadRequestException('Envie a imagem no campo "arquivo"');
  }
  const inicio = arquivo.buffer.subarray(0, 8).toString('hex');
  const tipo =
    inicio === '89504e470d0a1a0a'
      ? 'image/png'
      : inicio.startsWith('ffd8ff')
        ? 'image/jpeg'
        : null;
  if (!tipo) throw new BadRequestException('A logo deve ser PNG ou JPG');
  return `data:${tipo};base64,${arquivo.buffer.toString('base64')}`;
}

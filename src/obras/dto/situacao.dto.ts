import { IsIn, IsOptional, Matches } from 'class-validator';
import { SITUACOES } from '../situacao';
import type { Situacao } from '../situacao';

export class SituacaoDto {
  @IsIn(SITUACOES, { message: 'Situação inválida' })
  situacao: Situacao;

  /** Dia do envio ou da resposta do cliente (AAAA-MM-DD). Vazio = hoje. */
  @IsOptional()
  @Matches(/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, {
    message: 'Data no formato AAAA-MM-DD',
  })
  data?: string | null;
}

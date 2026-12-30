import { Type } from 'class-transformer';
import { IsIn, IsOptional } from 'class-validator';

export const PERIODOS = [3, 6, 12] as const;

export class DashboardQueryDto {
  /** Meses do período, contando o atual: 3, 6 ou 12 (padrão). */
  @IsOptional()
  @Type(() => Number)
  @IsIn(PERIODOS, { message: 'Período inválido: use 3, 6 ou 12 meses' })
  meses?: number;

  /** true = todas as esquadrias e todos os orçamentos sem resposta (para exportar). */
  @IsOptional()
  @IsIn(['true', 'false'], { message: 'completo deve ser true ou false' })
  completo?: string;
}

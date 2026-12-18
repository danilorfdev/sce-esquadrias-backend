import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { CLASSES } from '../classes';
import type { ClasseComponente } from '../classes';

/** Maiusculas e sem espacos nas pontas; texto vazio vira null. */
const texto = ({ value }: { value: unknown }): unknown => {
  if (typeof value !== 'string') return value;
  const limpo = value.trim().toUpperCase();
  return limpo === '' ? null : limpo;
};

/** Expressao: maiusculas e sem espacos. */
const expressao = ({ value }: { value: unknown }): unknown => {
  if (typeof value !== 'string') return value;
  const limpo = value.replace(/\s+/g, '').toUpperCase();
  return limpo === '' ? null : limpo;
};

export class ComponenteDto {
  @IsIn(CLASSES, { message: 'Classe: CM, AL, AM, AI ou CH' })
  classe: ClasseComponente;

  /** Id do material. Pode faltar so em linha importada que guarda materialCodigoAntigo. */
  @IsOptional()
  @IsInt()
  @Min(1)
  materialId?: number | null;

  @IsOptional()
  @Transform(texto)
  @IsString()
  @MaxLength(30)
  materialCodigoAntigo?: string | null;

  @IsOptional()
  @Transform(expressao)
  @IsString()
  @MaxLength(40)
  quantidade?: string | null;

  @IsOptional()
  @Transform(texto)
  @IsString()
  @MaxLength(1)
  uso?: string | null;

  @IsOptional()
  @Transform(expressao)
  @IsString()
  @MaxLength(40)
  formula?: string | null;

  @IsOptional()
  @Transform(texto)
  @IsString()
  @MaxLength(1)
  uso2?: string | null;

  @IsOptional()
  @Transform(expressao)
  @IsString()
  @MaxLength(40)
  formula2?: string | null;

  @IsOptional()
  @Transform(texto)
  @IsString()
  @MaxLength(5)
  angulo?: string | null;

  @IsOptional()
  @Transform(texto)
  @IsString()
  @MaxLength(4)
  posicao?: string | null;

  @IsOptional()
  @Transform(texto)
  @IsString()
  @MaxLength(80)
  condicao?: string | null;

  @IsOptional()
  @Transform(texto)
  @IsString()
  @MaxLength(60)
  observacao?: string | null;
}

export class CreateEsquadriaDto {
  @Transform(texto)
  @IsString({ message: 'Favor informar o código da esquadria' })
  @IsNotEmpty({ message: 'Favor informar o código da esquadria' })
  @MaxLength(13)
  @Matches(/^\S+$/, { message: 'O código da esquadria não pode ter espaços' })
  codigo: string;

  @Transform(texto)
  @IsString({ message: 'Favor informar o nome da esquadria' })
  @IsNotEmpty({ message: 'Favor informar o nome da esquadria' })
  @MaxLength(60)
  descricao: string;

  @Transform(texto)
  @IsString({ message: 'Favor informar a SÉRIE da esquadria' })
  @IsNotEmpty({ message: 'Favor informar a SÉRIE da esquadria' })
  @MaxLength(10)
  serie: string;

  @IsOptional()
  @Transform(texto)
  @IsString()
  @MaxLength(8)
  elevacao?: string | null;

  @IsOptional()
  @Transform(expressao)
  @IsString()
  @MaxLength(30)
  o?: string | null;

  @IsOptional()
  @Transform(expressao)
  @IsString()
  @MaxLength(30)
  p?: string | null;

  @IsOptional()
  @Transform(expressao)
  @IsString()
  @MaxLength(30)
  q?: string | null;

  @IsOptional()
  @Transform(expressao)
  @IsString()
  @MaxLength(30)
  r?: string | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(999999)
  larguraMin?: number | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(999999)
  larguraMax?: number | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(999999)
  alturaMin?: number | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(999999)
  alturaMax?: number | null;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  ipiPercentual?: number;

  @IsOptional()
  @IsBoolean()
  ativo?: boolean;

  @IsOptional()
  @IsString()
  observacoes?: string | null;

  /** Todas as linhas, de todas as classes. A ordem dentro de cada classe segue a da lista. */
  @ApiPropertyOptional({ type: [ComponenteDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(500)
  @ValidateNested({ each: true })
  @Type(() => ComponenteDto)
  componentes?: ComponenteDto[];
}

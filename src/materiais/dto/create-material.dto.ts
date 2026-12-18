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
  IsPositive,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { GRUPOS_MATERIAL, TIPOS_SECAO } from '../grupos';
import type { GrupoMaterial, TipoSecao } from '../grupos';

const aparar = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

const maiusculas = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim().toUpperCase() : value;

const valor = { maxDecimalPlaces: 4 };

/** Grupo 01. */
export class PerfilDto {
  @IsInt()
  @Min(1, { message: 'Informe o comprimento da barra (mm)' })
  @Max(20000)
  comprimentoBarraMm: number;

  @IsNumber(valor)
  @IsPositive({ message: 'Informe o peso por metro (kg)' })
  pesoMetroKg: number;

  @IsIn(TIPOS_SECAO, {
    message: 'Seção: S (sólido), T (tubular), V (ventilado) ou P (por metro)',
  })
  tipoSecao: TipoSecao;

  @IsOptional()
  @IsBoolean()
  beneficiavel?: boolean;

  @IsOptional()
  @IsNumber(valor)
  @Min(0)
  valorAnodizado?: number;

  @IsOptional()
  @IsNumber(valor)
  @Min(0)
  valorPintado?: number;

  @IsOptional()
  @IsNumber(valor)
  @Min(0)
  valorMetro?: number;
}

/** Grupo 02. */
export class AcessorioDto {
  @IsOptional()
  @Transform(maiusculas)
  @IsString()
  @MaxLength(20)
  embalagem?: string | null;

  /** Vazio ou zero grava 1, como no SCE antigo. */
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0)
  qtdEmbalagem?: number | null;

  @IsOptional()
  @IsBoolean()
  medidaEmMm?: boolean;
}

/** Grupo 03. */
export class ChapaDto {
  @IsInt()
  @Min(1, { message: 'Informe a largura da chapa (mm)' })
  larguraMm: number;

  @IsInt()
  @Min(1, { message: 'Informe a altura da chapa (mm)' })
  alturaMm: number;

  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive({
    message:
      'Informe a espessura (mm): ela alimenta a variável EV das fórmulas',
  })
  espessuraMm: number;

  @IsNumber(valor)
  @Min(0)
  valorM2: number;

  @IsInt()
  @Min(1, { message: 'Informe o fator de arredondamento (cm), no mínimo 1' })
  @Max(100)
  arredondamentoCm: number;

  @IsOptional()
  @IsBoolean()
  rotaciona?: boolean;
}

export class FornecedorMaterialDto {
  /** Id de um cliente marcado como fornecedor. */
  @IsInt()
  @Min(1)
  fornecedorId: number;

  @IsOptional()
  @Transform(aparar)
  @IsString()
  @MaxLength(30)
  codigoNoFornecedor?: string | null;
}

export class EquivalenciaDto {
  @Transform(maiusculas)
  @IsString()
  @IsNotEmpty()
  @MaxLength(30)
  fabricante: string;

  @Transform(maiusculas)
  @IsString()
  @IsNotEmpty()
  @MaxLength(30)
  codigo: string;

  @IsOptional()
  @IsNumber(valor)
  @IsPositive()
  pesoMetroKg?: number | null;
}

export class CreateMaterialDto {
  @IsIn(GRUPOS_MATERIAL, {
    message: 'Grupo: 01 (perfil), 02 (acessório) ou 03 (vidro/chapa)',
  })
  grupo: GrupoMaterial;

  @Transform(maiusculas)
  @IsString()
  @IsNotEmpty({ message: 'Código - preenchimento obrigatório' })
  @MaxLength(20)
  @Matches(/^\S+$/, { message: 'O código não pode ter espaços' })
  codigo: string;

  @Transform(maiusculas)
  @IsString()
  @IsNotEmpty({ message: 'Informe a descrição' })
  @MaxLength(120)
  descricao: string;

  @IsOptional()
  @Transform(maiusculas)
  @IsString()
  @MaxLength(10)
  unidade?: string | null;

  @IsOptional()
  @IsNumber(valor)
  @Min(0)
  valorNatural?: number;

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

  @ApiPropertyOptional({
    type: PerfilDto,
    description: 'Obrigatório no grupo 01',
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => PerfilDto)
  perfil?: PerfilDto;

  @ApiPropertyOptional({
    type: AcessorioDto,
    description: 'Obrigatório no grupo 02',
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => AcessorioDto)
  acessorio?: AcessorioDto;

  @ApiPropertyOptional({
    type: ChapaDto,
    description: 'Obrigatório no grupo 03',
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => ChapaDto)
  chapa?: ChapaDto;

  @ApiPropertyOptional({
    type: [FornecedorMaterialDto],
    description: 'Em ordem de prioridade',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => FornecedorMaterialDto)
  fornecedores?: FornecedorMaterialDto[];

  @ApiPropertyOptional({ type: [EquivalenciaDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => EquivalenciaDto)
  equivalencias?: EquivalenciaDto[];
}

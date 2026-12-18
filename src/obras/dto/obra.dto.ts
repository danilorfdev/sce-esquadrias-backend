import { ApiPropertyOptional, OmitType, PartialType } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsDateString,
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

const texto = ({ value }: { value: unknown }): unknown => {
  if (typeof value !== 'string') return value;
  const limpo = value.trim().toUpperCase();
  return limpo === '' ? null : limpo;
};
const dinheiro = { maxDecimalPlaces: 2 };

export class CorObraDto {
  @Transform(texto)
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  corCodigo: string;

  @IsNumber(dinheiro)
  @Min(0)
  valorKg: number;
}

export class CreateObraDto {
  /** Vazio = proximo numero (0001/26). */
  @IsOptional()
  @Transform(texto)
  @IsString()
  @MaxLength(10)
  @Matches(/^\S+$/, { message: 'O número da obra não pode ter espaços' })
  numero?: string | null;

  @Transform(texto)
  @IsString({ message: 'Informe o nome da obra' })
  @IsNotEmpty({ message: 'Informe o nome da obra' })
  @MaxLength(60)
  nome: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  clienteId?: number | null;

  @IsOptional()
  @Transform(texto)
  @IsString()
  @MaxLength(60)
  nomeCliente?: string | null;

  @IsOptional()
  @Transform(texto)
  @IsString()
  @MaxLength(40)
  aosCuidados?: string | null;

  @IsOptional()
  @Transform(texto)
  @IsString()
  @MaxLength(80)
  endereco?: string | null;

  @IsOptional()
  @Transform(texto)
  @IsString()
  @MaxLength(20)
  telefone?: string | null;

  @IsOptional()
  @IsDateString({}, { message: 'Data no formato AAAA-MM-DD' })
  data?: string | null;

  /** Vazios = os dos parametros. */
  @IsOptional() @IsNumber(dinheiro) @Min(0) valorKgSolido?: number;
  @IsOptional() @IsNumber(dinheiro) @Min(0) valorKgTubular?: number;
  @IsOptional() @IsNumber(dinheiro) @Min(0) valorKgVentilado?: number;
  @IsOptional() @IsNumber(dinheiro) @Min(0) @Max(100) acrescimoPeso?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(9)
  fornecedor?: number;

  @IsOptional()
  @IsString()
  observacoes?: string | null;

  @ApiPropertyOptional({ type: [CorObraDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => CorObraDto)
  cores?: CorObraDto[];
}

/** O numero nao muda depois de criado. */
export class UpdateObraDto extends PartialType(
  OmitType(CreateObraDto, ['numero'] as const),
) {}

export class DuplicarObraDto {
  @IsOptional()
  @Transform(texto)
  @IsString()
  @MaxLength(10)
  numero?: string | null;

  @IsOptional()
  @Transform(texto)
  @IsString()
  @MaxLength(60)
  nome?: string | null;
}

const medida = () => [IsOptional(), IsInt(), Min(0), Max(999999)];
const aplicar =
  (...decs: PropertyDecorator[]): PropertyDecorator =>
  (alvo, chave) =>
    decs.forEach((d) => d(alvo, chave));
const expressao = ({ value }: { value: unknown }): unknown => {
  if (typeof value !== 'string') return value;
  const limpo = value.replace(/\s+/g, '').toUpperCase();
  return limpo === '' ? null : limpo;
};
const constante = () =>
  aplicar(IsOptional(), Transform(expressao), IsString(), MaxLength(30));

export class CreateItemDto {
  @IsOptional()
  @Transform(texto)
  @IsString()
  @MaxLength(10)
  tipo?: string | null;

  @IsInt({ message: 'Favor informar o código da ESQUADRIA.' })
  @Min(1)
  esquadriaId: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  contramarcoId?: number | null;

  @IsInt({ message: 'Favor informar a QUANTIDADE da esquadria.' })
  @Min(1, { message: 'Favor informar a QUANTIDADE da esquadria.' })
  @Max(99999)
  quantidade: number;

  @IsInt({ message: 'Favor informar a LARGURA da esquadria.' })
  @Min(1, { message: 'Favor informar a LARGURA da esquadria.' })
  @Max(999999)
  largura: number;

  @IsInt({ message: 'Favor informar a ALTURA da esquadria.' })
  @Min(1, { message: 'Favor informar a ALTURA da esquadria.' })
  @Max(999999)
  altura: number;

  @aplicar(...medida()) a?: number | null;
  @aplicar(...medida()) b?: number | null;
  @aplicar(...medida()) c?: number | null;
  @aplicar(...medida()) d?: number | null;
  @aplicar(...medida()) e?: number | null;
  @aplicar(...medida()) f?: number | null;
  @aplicar(...medida()) g?: number | null;
  @aplicar(...medida()) i?: number | null;
  @aplicar(...medida()) j?: number | null;
  @aplicar(...medida()) x?: number | null;
  @aplicar(...medida()) y?: number | null;
  @aplicar(...medida()) z?: number | null;
  @aplicar(...medida()) m?: number | null;
  @aplicar(...medida()) n?: number | null;

  /** Vazias na criacao = as constantes do modelo. */
  @constante() o?: string | null;
  @constante() p?: string | null;
  @constante() q?: string | null;
  @constante() r?: string | null;

  @IsOptional()
  @Transform(texto)
  @IsString()
  @MaxLength(20)
  corCodigo?: string | null;

  @IsOptional()
  @IsInt()
  @Min(1)
  vidroId?: number | null;

  @IsOptional()
  @Transform(texto)
  @IsString()
  @MaxLength(40)
  localizacao?: string | null;

  @IsOptional() @IsNumber(dinheiro) @Min(0) maoObraFabricacao?: number;
  @IsOptional() @IsNumber(dinheiro) @Min(0) maoObraInstalacao?: number;
  @IsOptional() @IsNumber(dinheiro) @Min(0) valorAcessorio?: number;

  @IsOptional()
  @IsBoolean()
  calcula?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  observacao?: string | null;
}

export class UpdateItemDto extends PartialType(CreateItemDto) {}

import { Transform } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { UFS } from '../../clientes/dto/create-cliente.dto';

/** Texto vazio vira nulo. */
const texto = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() || null : value;

const dinheiro = { maxDecimalPlaces: 2 };

export class UpdateParametrosDto {
  @IsOptional() @IsNumber(dinheiro) @Min(0) valorKgSolido?: number;
  @IsOptional() @IsNumber(dinheiro) @Min(0) valorKgTubular?: number;
  @IsOptional() @IsNumber(dinheiro) @Min(0) valorKgVentilado?: number;
  @IsOptional() @IsNumber(dinheiro) @Min(0) @Max(100) ipiCompraSolido?: number;
  @IsOptional() @IsNumber(dinheiro) @Min(0) @Max(100) ipiCompraTubular?: number;
  @IsOptional() @IsNumber(dinheiro) @Min(0) @Max(99) ipiVenda?: number;
  @IsOptional() @IsNumber(dinheiro) @Min(0) @Max(99) icmsVenda?: number;
  @IsOptional() @IsNumber(dinheiro) @Min(0) @Max(100) acrescimoPeso?: number;
  @IsOptional() @IsInt() @Min(0) @Max(100) descontoSerra4545?: number;
  @IsOptional() @IsInt() @Min(0) @Max(100) descontoSerra4590?: number;
  @IsOptional() @IsInt() @Min(0) @Max(100) descontoSerra9090?: number;
  @IsOptional() @IsInt() @Min(0) @Max(100) descontoSerraOutros?: number;
  @IsOptional() @IsInt() @Min(0) @Max(1000) descontoBarra?: number;

  @IsOptional()
  @IsIn(['K', 'H'], {
    message: 'Favor informar K para valor por Kilo ou H para Horas.',
  })
  maoObraPor?: 'K' | 'H';

  @IsOptional()
  @IsIn(['L', 'B'], { message: 'Favor informar somente L ou B' })
  maoObraSobre?: 'L' | 'B';

  @IsOptional() @IsNumber(dinheiro) @Min(0) valorHora?: number;
  @IsOptional() @IsNumber(dinheiro) @Min(0) valorSucataKg?: number;
  @IsOptional() @IsInt() @Min(0) @Max(20000) otimizacaoDe?: number;
  @IsOptional() @IsInt() @Min(0) @Max(20000) otimizacaoAte?: number;
  @IsOptional() @IsInt() @Min(0) @Max(20000) otimizacaoIntervalo?: number;
  @IsOptional() @IsNumber(dinheiro) @Min(0) @Max(100) taxaTransporte?: number;
  @IsOptional() @IsNumber(dinheiro) @Min(0) @Max(100) taxaFinanceira?: number;
  @IsOptional() @IsNumber(dinheiro) @Min(0) @Max(100) taxaOutros?: number;

  @IsOptional() @Transform(texto) @IsString() @MaxLength(80) empresaNome?:
    string | null;
  @IsOptional() @Transform(texto) @IsString() @MaxLength(20) empresaCnpj?:
    string | null;
  @IsOptional() @Transform(texto) @IsString() @MaxLength(120) empresaEndereco?:
    string | null;
  @IsOptional() @Transform(texto) @IsString() @MaxLength(40) empresaTelefone?:
    string | null;
  @IsOptional() @Transform(texto) @IsString() @MaxLength(80) empresaEmail?:
    string | null;
  @IsOptional()
  @Transform(texto)
  @IsString()
  @MaxLength(160)
  empresaRazaoSocial?: string | null;
  @IsOptional()
  @Transform(texto)
  @IsString()
  @MaxLength(30)
  empresaInscricaoEstadual?: string | null;
  @IsOptional()
  @Transform(texto)
  @IsString()
  @MaxLength(120)
  empresaSite?: string | null;
  @IsOptional()
  @Transform(texto)
  @IsString()
  @MaxLength(9)
  empresaCep?: string | null;
  @IsOptional()
  @Transform(texto)
  @IsString()
  @MaxLength(160)
  empresaRua?: string | null;
  @IsOptional()
  @Transform(texto)
  @IsString()
  @MaxLength(10)
  empresaNumero?: string | null;
  @IsOptional()
  @Transform(texto)
  @IsString()
  @MaxLength(80)
  empresaComplemento?: string | null;
  @IsOptional()
  @Transform(texto)
  @IsString()
  @MaxLength(80)
  empresaBairro?: string | null;
  @IsOptional()
  @Transform(texto)
  @IsString()
  @MaxLength(80)
  empresaCidade?: string | null;
  @IsOptional() @Transform(texto) @IsIn(UFS) empresaUf?: string | null;
  @IsOptional()
  @Transform(texto)
  @IsString()
  @MaxLength(2000)
  observacoesOrcamento?: string | null;
}

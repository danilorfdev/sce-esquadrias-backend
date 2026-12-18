import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsIn,
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';

// prettier-ignore
export const UFS = [
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA',
  'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO',
];

/** Ajusta o texto recebido; texto que fica vazio vira null (campo sem valor). */
const texto =
  (ajuste: (valor: string) => string) =>
  ({ value }: { value: unknown }): unknown =>
    typeof value === 'string' ? ajuste(value) || null : value;

const aparado = texto((v) => v.trim());
const soDigitos = texto((v) => v.replace(/\D/g, ''));

export class CreateClienteDto {
  /** @example false */
  @IsOptional()
  @IsBoolean()
  fornecedor?: boolean;

  /** Padrão `true`. Pelo menos um entre `fornecedor` e `cliente` precisa ser `true`. */
  @IsOptional()
  @IsBoolean()
  cliente?: boolean;

  /**
   * F = pessoa física (documento é CPF), J = jurídica (documento é CNPJ).
   * @example J
   */
  @IsIn(['F', 'J'])
  pessoa: 'F' | 'J';

  /**
   * CPF ou CNPJ, conforme `pessoa`. Aceita máscara; só os caracteres são gravados.
   * @example 00.000.000/0001-91
   */
  @IsOptional()
  @Transform(texto((v) => v.toUpperCase().replace(/[^0-9A-Z]/g, '')))
  @Matches(/^(\d{11}|[0-9A-Z]{12}\d{2})$/, {
    message: 'documento deve ser um CPF (11 dígitos) ou CNPJ (14 caracteres)',
  })
  documento?: string | null;

  /** @example Vidraçaria Exemplo */
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  nome: string;

  @IsOptional()
  @Transform(aparado)
  @IsString()
  @MaxLength(160)
  razaoSocial?: string | null;

  /** @example 1990-05-20 */
  @IsOptional()
  @Transform(aparado)
  @IsISO8601({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'nascimento deve estar no formato AAAA-MM-DD',
  })
  nascimento?: string | null;

  /** @example 30622-460 */
  @IsOptional()
  @Transform(soDigitos)
  @Matches(/^\d{8}$/, { message: 'cep deve ter 8 dígitos' })
  cep?: string | null;

  @IsOptional()
  @Transform(aparado)
  @IsString()
  @MaxLength(80)
  cidade?: string | null;

  /** @example 3106200 */
  @IsOptional()
  @Transform(soDigitos)
  @Matches(/^\d{7}$/, { message: 'codigoIbge deve ter 7 dígitos' })
  codigoIbge?: string | null;

  /** @example MG */
  @IsOptional()
  @Transform(texto((v) => v.trim().toUpperCase()))
  @IsIn(UFS)
  uf?: string | null;

  @IsOptional()
  @Transform(aparado)
  @IsString()
  @MaxLength(160)
  endereco?: string | null;

  @IsOptional()
  @Transform(aparado)
  @IsString()
  @MaxLength(10)
  numero?: string | null;

  @IsOptional()
  @Transform(aparado)
  @IsString()
  @MaxLength(80)
  complemento?: string | null;

  @IsOptional()
  @Transform(aparado)
  @IsString()
  @MaxLength(80)
  bairro?: string | null;

  /** Com DDD. @example (31) 3256-2777 */
  @IsOptional()
  @Transform(soDigitos)
  @Matches(/^\d{10,11}$/, {
    message: 'fone deve ter DDD e número (10 ou 11 dígitos)',
  })
  fone?: string | null;

  /** Com DDD. @example (31) 99383-4440 */
  @IsOptional()
  @Transform(soDigitos)
  @Matches(/^\d{10,11}$/, {
    message: 'celular deve ter DDD e número (10 ou 11 dígitos)',
  })
  celular?: string | null;

  @IsOptional()
  @Transform(texto((v) => v.trim().toLowerCase()))
  @IsEmail()
  @MaxLength(160)
  email?: string | null;

  @IsOptional()
  @Transform(aparado)
  @IsString()
  @MaxLength(500)
  observacao?: string | null;
}

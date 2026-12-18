import { Transform } from 'class-transformer';
import {
  Equals,
  IsEmail,
  IsNotEmpty,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

const texto =
  (ajuste: (valor: string) => string) =>
  ({ value }: { value: unknown }): unknown =>
    typeof value === 'string' ? ajuste(value) : value;

export class CadastroDto {
  /** @example Maria Silva */
  @Transform(texto((v) => v.trim()))
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  nome: string;

  /** @example maria@empresa.com.br */
  @Transform(texto((v) => v.trim().toLowerCase()))
  @IsEmail()
  @MaxLength(160)
  email: string;

  /**
   * Com DDD. Aceita máscara; só os dígitos são gravados.
   * @example (11) 91234-5678
   */
  @Transform(texto((v) => v.replace(/\D/g, '')))
  @Matches(/^\d{10,11}$/, {
    message: 'telefone deve ter DDD e número (10 ou 11 dígitos)',
  })
  telefone: string;

  /** @example senha12345 */
  @IsString()
  @MinLength(8)
  @MaxLength(72)
  senha: string;

  /**
   * Precisa ser `true`: o usuário aceitou os termos de uso.
   * @example true
   */
  @Equals(true, { message: 'É preciso aceitar os termos de uso' })
  termosDeUso: boolean;
}

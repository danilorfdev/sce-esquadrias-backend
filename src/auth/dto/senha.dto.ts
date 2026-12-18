import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsNotEmpty,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class EsqueciSenhaDto {
  /** @example maria@empresa.com.br */
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(160)
  email: string;
}

export class RedefinirSenhaDto {
  /** Token recebido no link do e-mail. */
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  token: string;

  /** Nova senha. @example novaSenha123 */
  @IsString()
  @MinLength(8)
  @MaxLength(72)
  senha: string;
}

export class MensagemDto {
  mensagem: string;
}

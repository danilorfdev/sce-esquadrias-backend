import { Transform } from 'class-transformer';
import { IsEmail, IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class LoginDto {
  /** @example admin@sce.local */
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(160)
  email: string;

  /** @example admin12345 */
  @IsString()
  @IsNotEmpty()
  @MaxLength(72)
  senha: string;
}

export class UsuarioLogadoDto {
  id: number;
  nome: string;
  email: string;
}

export class LoginRespostaDto {
  /** Token JWT. Envie em `Authorization: Bearer <token>`. */
  accessToken: string;
  /** @example Bearer */
  tokenType: string;
  usuario: UsuarioLogadoDto;
}

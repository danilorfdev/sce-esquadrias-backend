import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { UsuarioLogadoDto } from './login.dto';

const texto =
  (ajuste: (valor: string) => string | null) =>
  ({ value }: { value: unknown }): unknown =>
    typeof value === 'string' ? ajuste(value) : value;

export class PerfilDto extends UsuarioLogadoDto {
  telefone: string | null;
}

export class UpdatePerfilDto {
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

  /** Com DDD. Aceita máscara; vazio apaga. @example (11) 91234-5678 */
  @IsOptional()
  @Transform(texto((v) => v.replace(/\D/g, '') || null))
  @Matches(/^\d{10,11}$/, {
    message: 'telefone deve ter DDD e número (10 ou 11 dígitos)',
  })
  telefone?: string | null;

  /** Obrigatória só para trocar o e-mail, que é o login e recebe o "esqueci a senha". */
  @IsOptional()
  @IsString()
  @MaxLength(72)
  senhaAtual?: string;
}

export class TrocarSenhaDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(72)
  senhaAtual: string;

  /** @example novaSenha123 */
  @IsString()
  @MinLength(8)
  @MaxLength(72)
  novaSenha: string;
}

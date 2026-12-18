import { Transform } from 'class-transformer';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';

const texto = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim().toUpperCase() : value;

/** Tela "Duplicação de Esquadrias" do SCE antigo: copia o modelo com outro codigo. */
export class DuplicarEsquadriaDto {
  @Transform(texto)
  @IsString()
  @IsNotEmpty({ message: 'Favor informar o número da nova esquadria' })
  @MaxLength(13)
  @Matches(/^\S+$/, { message: 'O código da esquadria não pode ter espaços' })
  codigo: string;

  @IsOptional()
  @Transform(texto)
  @IsString()
  @MaxLength(60)
  descricao?: string;
}

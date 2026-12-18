import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsNumber,
  Max,
  Min,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

const aparar = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

export class CreateCorDto {
  @Transform(aparar)
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  codigo: string;

  @Transform(aparar)
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  descricao: string;

  @IsOptional()
  @Transform(aparar)
  @IsString()
  @MaxLength(10)
  sigla?: string | null;

  /** Valor do beneficiamento por kg de perfil. */
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  valorKg?: number;

  /** Cor dos acessorios: 1 natural, 2 preto, 3 bronze 01, 4 branco, 5 bronze 02, 6 bronze 03. */
  @IsOptional()
  @IsInt()
  @Min(1, {
    message:
      'Faixa: 1 natural, 2 preto, 3 bronze 01, 4 branco, 5 bronze 02 ou 6 bronze 03',
  })
  @Max(6, {
    message:
      'Faixa: 1 natural, 2 preto, 3 bronze 01, 4 branco, 5 bronze 02 ou 6 bronze 03',
  })
  faixa?: number;

  @IsOptional()
  @IsBoolean()
  ativo?: boolean;

  @IsOptional()
  @IsString()
  observacoes?: string | null;
}

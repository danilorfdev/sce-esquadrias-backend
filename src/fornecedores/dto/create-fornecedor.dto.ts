import { Transform } from 'class-transformer';
import {
  ArrayUnique,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { CreateClienteDto } from '../../clientes/dto/create-cliente.dto';
import { CATEGORIAS_FORNECEDOR } from '../categorias';
import type { CategoriaFornecedor } from '../categorias';

/** Texto vazio vira null. */
const aparado = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() || null : value;

export class CreateFornecedorDto extends CreateClienteDto {
  /** @example ["perfis", "vidros"] */
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsIn(CATEGORIAS_FORNECEDOR, { each: true })
  fornece?: CategoriaFornecedor[];

  /** Pessoa com quem falar no fornecedor. */
  @IsOptional()
  @Transform(aparado)
  @IsString()
  @MaxLength(80)
  contato?: string | null;

  /** @example 30 e 60 dias */
  @IsOptional()
  @Transform(aparado)
  @IsString()
  @MaxLength(60)
  pagamento?: string | null;

  /** @example 7 */
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(365)
  prazoEntregaDias?: number | null;
}

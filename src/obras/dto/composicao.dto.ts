import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsIn, ValidateNested } from 'class-validator';
import { ComponenteDto } from '../../esquadrias/dto/create-esquadria.dto';
import type { OrigemComponente } from '../obra-item-componente.entity';

export class ComponenteItemDto extends ComponenteDto {
  /** E = linha da esquadria, C = linha do contramarco. */
  @ApiProperty({ enum: ['E', 'C'] })
  @IsIn(['E', 'C'], {
    message: 'Origem deve ser E (esquadria) ou C (contramarco)',
  })
  origem: OrigemComponente;
}

/** Composicao propria do item: substitui todas as linhas. */
export class ComposicaoItemDto {
  @IsArray()
  @ArrayMaxSize(500)
  @ValidateNested({ each: true })
  @Type(() => ComponenteItemDto)
  componentes: ComponenteItemDto[];
}

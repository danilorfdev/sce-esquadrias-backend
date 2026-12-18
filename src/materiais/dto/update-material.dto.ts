import { OmitType, PartialType } from '@nestjs/swagger';
import { CreateMaterialDto } from './create-material.dto';

/** Grupo e codigo nao mudam: os modelos de esquadria apontam para eles (no SCE antigo o codigo travava na alteracao). */
export class UpdateMaterialDto extends PartialType(
  OmitType(CreateMaterialDto, ['grupo', 'codigo'] as const),
) {}

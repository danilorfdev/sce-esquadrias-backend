import { OmitType, PartialType } from '@nestjs/swagger';
import { CreateEsquadriaDto } from './create-esquadria.dto';

/** O codigo nao muda: os orcamentos apontam para ele. `componentes`, quando vem, substitui todas as linhas. */
export class UpdateEsquadriaDto extends PartialType(
  OmitType(CreateEsquadriaDto, ['codigo'] as const),
) {}

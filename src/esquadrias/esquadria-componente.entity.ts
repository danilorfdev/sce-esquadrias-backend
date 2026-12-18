import { Entity, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { ComponenteBase } from './componente-base';
import { Esquadria } from './esquadria.entity';

/**
 * Uma linha do modelo (ITENGRUP do SCE antigo): material, quantidade e medida calculadas
 * a partir de L, H, medidas auxiliares, modulos e constantes do item do orcamento.
 */
@Entity('esquadrias_componentes')
export class EsquadriaComponente extends ComponenteBase {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => Esquadria, (e) => e.componentes, {
    onDelete: 'CASCADE',
    orphanedRowAction: 'delete',
  })
  esquadria: Esquadria;
}

import { Column, Entity, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { decimal } from './decimal';
import { Material } from './material.entity';

/** Codigo do mesmo material em outro fabricante (Belmetal, Alcoa, Alcan, CBA, Hydro...). */
@Entity('materiais_equivalencias')
export class MaterialEquivalencia {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => Material, (m) => m.equivalencias, {
    onDelete: 'CASCADE',
    orphanedRowAction: 'delete',
  })
  material: Material;

  @Column({ type: 'varchar', length: 30 })
  fabricante: string;

  @Column({ type: 'varchar', length: 30 })
  codigo: string;

  /** Peso por metro no fabricante, quando difere (perfis). */
  @Column({
    type: 'decimal',
    precision: 10,
    scale: 4,
    nullable: true,
    transformer: decimal,
  })
  pesoMetroKg: number | null;
}

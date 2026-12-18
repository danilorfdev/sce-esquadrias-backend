import { Column, Entity, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { decimal } from '../materiais/decimal';
import { Obra } from './obra.entity';

/** Preco do beneficiamento de uma cor nesta obra. Sem linha aqui, vale o valor/kg do cadastro de cores. */
@Entity('obras_cores')
export class ObraCor {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => Obra, (o) => o.cores, {
    onDelete: 'CASCADE',
    orphanedRowAction: 'delete',
  })
  obra: Obra;

  @Column({ type: 'varchar', length: 20 })
  corCodigo: string;

  @Column({
    type: 'decimal',
    precision: 10,
    scale: 2,
    default: 0,
    transformer: decimal,
  })
  valorKg: number;
}

import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { decimal } from './decimal';

/** Dados extras do grupo 02 (acessorio). */
@Entity('materiais_acessorio')
export class MaterialAcessorio {
  @PrimaryGeneratedColumn()
  id: number;

  /** Ex.: CX, PCT, RL. */
  @Column({ type: 'varchar', length: 20, nullable: true })
  embalagem: string | null;

  /** Quantidade por embalagem. Nunca zero: o custo e (valor / qtdEmbalagem) x quantidade. */
  @Column({
    type: 'decimal',
    precision: 12,
    scale: 3,
    default: 1,
    transformer: decimal,
  })
  qtdEmbalagem: number;

  /** true = a quantidade calculada vem em mm e e convertida para metros (/1000). */
  @Column({ type: 'boolean', default: false })
  medidaEmMm: boolean;
}

import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { decimal } from '../materiais/decimal';
import { EsquadriaComponente } from './esquadria-componente.entity';

/**
 * Modelo de esquadria (CADITRED + ESQUAX01 do SCE antigo): cabecalho, constantes e tolerancias.
 * Os materiais e formulas ficam em EsquadriaComponente.
 */
@Entity('esquadrias')
export class Esquadria {
  @PrimaryGeneratedColumn()
  id: number;

  /** Codigo do modelo, em maiusculas. Nao muda depois de criado (os orcamentos apontam para ele). */
  @Column({ type: 'varchar', length: 13, unique: true })
  codigo: string;

  @Column({ type: 'varchar', length: 60 })
  descricao: string;

  /** Linha do fabricante: SUPREMA, GOLD, ATLANTA... */
  @Column({ type: 'varchar', length: 10 })
  serie: string;

  /** Codigo do desenho de elevacao (CADELEV / pasta ELEVACAO do SCE antigo). */
  @Column({ type: 'varchar', length: 8, nullable: true })
  elevacao: string | null;

  /** Constantes O, P, Q e R: valores ou expressoes que as formulas e condicoes usam. */
  @Column({ type: 'varchar', length: 30, nullable: true })
  o: string | null;

  @Column({ type: 'varchar', length: 30, nullable: true })
  p: string | null;

  @Column({ type: 'varchar', length: 30, nullable: true })
  q: string | null;

  @Column({ type: 'varchar', length: 30, nullable: true })
  r: string | null;

  /** Tolerancias em mm. Fora delas o orcamento so avisa, nao bloqueia (como no SCE antigo). */
  @Column({ type: 'int', nullable: true })
  larguraMin: number | null;

  @Column({ type: 'int', nullable: true })
  larguraMax: number | null;

  @Column({ type: 'int', nullable: true })
  alturaMin: number | null;

  @Column({ type: 'int', nullable: true })
  alturaMax: number | null;

  @Column({
    type: 'decimal',
    precision: 5,
    scale: 2,
    default: 0,
    transformer: decimal,
  })
  ipiPercentual: number;

  @Column({ type: 'boolean', default: true })
  ativo: boolean;

  @Column({ type: 'text', nullable: true })
  observacoes: string | null;

  @OneToMany(() => EsquadriaComponente, (c) => c.esquadria, { cascade: true })
  componentes: EsquadriaComponente[];

  @CreateDateColumn()
  criadoEm: Date;

  @UpdateDateColumn()
  atualizadoEm: Date;
}

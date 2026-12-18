import { decimal } from '../materiais/decimal';
import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

/** Campos de docs/cadastro_cores.md do sce-esquadrias-web. */
@Entity('cores')
export class Cor {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 20, unique: true })
  codigo: string;

  @Column({ type: 'varchar', length: 120 })
  descricao: string;

  /** Sigla usada na geracao de codigo automatico. */
  @Column({ type: 'varchar', length: 10, nullable: true })
  sigla: string | null;

  /** Valor do beneficiamento (anodizacao/pintura) por kg de perfil. */
  @Column({
    type: 'decimal',
    precision: 10,
    scale: 2,
    default: 0,
    transformer: decimal,
  })
  valorKg: number;

  /**
   * Cor dos acessorios (variavel AN nas condicoes dos modelos): 1 natural, 2 preto, 3 bronze 01,
   * 4 branco, 5 bronze 02, 6 bronze 03.
   */
  @Column({ type: 'int', default: 1 })
  faixa: number;

  @Column({ type: 'boolean', default: true })
  ativo: boolean;

  @Column({ type: 'text', nullable: true })
  observacoes: string | null;

  @CreateDateColumn()
  criadoEm: Date;

  @UpdateDateColumn()
  atualizadoEm: Date;
}

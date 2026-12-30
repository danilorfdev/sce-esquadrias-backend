import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Cliente } from '../clientes/cliente.entity';
import { Material } from './material.entity';

/** Fornecedores do material (no SCE antigo eram 3 campos fixos: A, B e C). */
@Entity('materiais_fornecedores')
export class MaterialFornecedor {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => Material, (m) => m.fornecedores, {
    onDelete: 'CASCADE',
    orphanedRowAction: 'delete',
  })
  material: Material;

  @Column({ type: 'int' })
  fornecedorId: number;

  /** Linha da tabela clientes marcada como fornecedor (src/fornecedores). */
  @ManyToOne(() => Cliente, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'fornecedorId' })
  fornecedor: Cliente;

  /** Codigo do material no catalogo do fornecedor. */
  @Column({ type: 'varchar', length: 30, nullable: true })
  codigoNoFornecedor: string | null;

  /** 1 = fornecedor principal. Segue a ordem da lista enviada. */
  @Column({ type: 'int' })
  prioridade: number;
}

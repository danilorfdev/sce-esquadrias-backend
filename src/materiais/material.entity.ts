import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  OneToMany,
  OneToOne,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import { decimal } from './decimal';
import type { GrupoMaterial } from './grupos';
import { MaterialAcessorio } from './material-acessorio.entity';
import { MaterialChapa } from './material-chapa.entity';
import { MaterialEquivalencia } from './material-equivalencia.entity';
import { MaterialFornecedor } from './material-fornecedor.entity';
import { MaterialPerfil } from './material-perfil.entity';

/**
 * Material do estoque (CADESTOQ do SCE antigo): perfil, acessorio ou vidro/chapa.
 * Os dados comuns ficam aqui; os de cada grupo, na tabela de detalhe do grupo.
 */
@Entity('materiais')
@Unique('UQ_materiais_grupo_codigo', ['grupo', 'codigo'])
export class Material {
  @PrimaryGeneratedColumn()
  id: number;

  /** 01 perfil, 02 acessorio, 03 vidro/chapa. Nao muda depois de criado. */
  @Column({ type: 'varchar', length: 2 })
  grupo: GrupoMaterial;

  /** Codigo dentro do grupo, em maiusculas. Nao muda depois de criado (os modelos apontam para ele). */
  @Column({ type: 'varchar', length: 20 })
  codigo: string;

  @Column({ type: 'varchar', length: 120 })
  descricao: string;

  /**
   * Chave do material no SCE antigo (GR_CODIGO_COMP do CADESTOQ: grupo + codigo + comprimento da barra).
   * Preenchida so pela importacao; serve para ligar os modelos de esquadria antigos a este material.
   */
  @Column({ type: 'varchar', length: 30, nullable: true, unique: true })
  codigoAntigo: string | null;

  /** Ex.: BR (barra), PC, M, M2, KG. */
  @Column({ type: 'varchar', length: 10, nullable: true })
  unidade: string | null;

  /** Custo unitario do material natural (acessorio: preco da embalagem). */
  @Column({
    type: 'decimal',
    precision: 12,
    scale: 4,
    default: 0,
    transformer: decimal,
  })
  valorNatural: number;

  /** IPI de compra, somado ao custo do material no orcamento. */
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

  @OneToOne(() => MaterialPerfil, { cascade: true, nullable: true })
  @JoinColumn()
  perfil: MaterialPerfil | null;

  @OneToOne(() => MaterialAcessorio, { cascade: true, nullable: true })
  @JoinColumn()
  acessorio: MaterialAcessorio | null;

  @OneToOne(() => MaterialChapa, { cascade: true, nullable: true })
  @JoinColumn()
  chapa: MaterialChapa | null;

  @OneToMany(() => MaterialFornecedor, (f) => f.material, { cascade: true })
  fornecedores: MaterialFornecedor[];

  @OneToMany(() => MaterialEquivalencia, (e) => e.material, { cascade: true })
  equivalencias: MaterialEquivalencia[];

  @CreateDateColumn()
  criadoEm: Date;

  @UpdateDateColumn()
  atualizadoEm: Date;
}

import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Cliente } from '../clientes/cliente.entity';
import { decimal } from '../materiais/decimal';
import { ObraCor } from './obra-cor.entity';
import { ObraItem } from './obra-item.entity';
import type { Situacao } from './situacao';

const dinheiro = {
  type: 'decimal',
  precision: 12,
  scale: 2,
  default: 0,
  transformer: decimal,
} as const;

/** Obra / orcamento (CADOBRED do SCE antigo). */
@Entity('obras')
export class Obra {
  @PrimaryGeneratedColumn()
  id: number;

  /** Numero do orcamento. Gerado na criacao (0001/26) quando nao vem; os antigos mantem o numero. */
  @Column({ type: 'varchar', length: 10, unique: true })
  numero: string;

  @Column({ type: 'varchar', length: 60 })
  nome: string;

  @Column({ type: 'int', nullable: true })
  clienteId: number | null;

  @ManyToOne(() => Cliente, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'clienteId' })
  cliente: Cliente | null;

  /** Nome do cliente quando ele nao esta no cadastro (obras importadas). */
  @Column({ type: 'varchar', length: 60, nullable: true })
  nomeCliente: string | null;

  @Column({ type: 'varchar', length: 40, nullable: true })
  aosCuidados: string | null;

  @Column({ type: 'varchar', length: 80, nullable: true })
  endereco: string | null;

  @Column({ type: 'varchar', length: 20, nullable: true })
  telefone: string | null;

  /** AAAA-MM-DD */
  @Column({ type: 'date', nullable: true })
  data: string | null;

  /** R$/kg do aluminio desta obra (copiados dos parametros na criacao). */
  @Column(dinheiro)
  valorKgSolido: number;

  @Column(dinheiro)
  valorKgTubular: number;

  @Column(dinheiro)
  valorKgVentilado: number;

  /** % somado ao peso dos perfis (OBRAAX01 do SCE antigo). */
  @Column({
    type: 'decimal',
    precision: 6,
    scale: 2,
    default: 0,
    transformer: decimal,
  })
  acrescimoPeso: number;

  /** Variavel FO das formulas (fornecedor do perfil). */
  @Column({ type: 'int', default: 1 })
  fornecedor: number;

  @Column({ type: 'text', nullable: true })
  observacoes: string | null;

  /** Formacao do preco escolhida por ultimo (tela VIRTUAL.C10 do SCE antigo). Nulo = ainda nao formado. */
  @Column({ type: 'int', nullable: true })
  precoMetodo: number | null;

  /** R$/kg ou % do metodo. */
  @Column({
    type: 'decimal',
    precision: 12,
    scale: 4,
    default: 0,
    transformer: decimal,
  })
  precoValor: number;

  /** Metodo 5: multiplicador dos acessorios. */
  @Column({
    type: 'decimal',
    precision: 12,
    scale: 4,
    default: 0,
    transformer: decimal,
  })
  precoValorAcessorios: number;

  @Column({ type: 'boolean', default: false })
  precoArredondarAcessorios: boolean;

  @Column({ type: 'boolean', default: false })
  precoArredondarValor: boolean;

  /** Andamento do orcamento. Muda so por PUT /obras/:id/situacao. */
  @Column({ type: 'varchar', length: 12, default: 'elaboracao' })
  situacao: Situacao;

  /** Valor de venda gravado no envio ao cliente. */
  @Column({
    type: 'decimal',
    precision: 14,
    scale: 2,
    nullable: true,
    transformer: decimal,
  })
  valorEnviado: number | null;

  /** AAAA-MM-DD */
  @Column({ type: 'date', nullable: true })
  enviadoEm: string | null;

  /** Dia em que o cliente aprovou ou recusou (AAAA-MM-DD). */
  @Column({ type: 'date', nullable: true })
  respondidoEm: string | null;

  @OneToMany(() => ObraItem, (i) => i.obra, { cascade: true })
  itens: ObraItem[];

  /** Valor por kg do beneficiamento de cada cor nesta obra (OBRAAX02 do SCE antigo). */
  @OneToMany(() => ObraCor, (c) => c.obra, { cascade: true })
  cores: ObraCor[];

  @CreateDateColumn()
  criadoEm: Date;

  @UpdateDateColumn()
  atualizadoEm: Date;
}

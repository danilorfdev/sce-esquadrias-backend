import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import type { CategoriaFornecedor } from '../fornecedores/categorias';

/**
 * Cliente e/ou fornecedor: a mesma linha serve aos dois papeis. Cada um tem o seu modulo
 * (src/clientes e src/fornecedores), que so enxerga as linhas com a sua marcacao.
 */
@Entity('clientes')
export class Cliente {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'boolean', default: false })
  fornecedor: boolean;

  @Column({ type: 'boolean', default: true })
  cliente: boolean;

  /** F = pessoa fisica (documento e CPF), J = juridica (documento e CNPJ). */
  @Column({ type: 'varchar', length: 1 })
  pessoa: 'F' | 'J';

  /** CPF ou CNPJ sem pontuacao. Nao se repete entre cadastros; vazio e permitido. */
  @Column({ type: 'varchar', length: 14, nullable: true, unique: true })
  documento: string | null;

  @Column({ type: 'varchar', length: 120 })
  nome: string;

  @Column({ type: 'varchar', length: 160, nullable: true })
  razaoSocial: string | null;

  /** AAAA-MM-DD */
  @Column({ type: 'date', nullable: true })
  nascimento: string | null;

  /** So os 8 digitos. */
  @Column({ type: 'varchar', length: 8, nullable: true })
  cep: string | null;

  @Column({ type: 'varchar', length: 80, nullable: true })
  cidade: string | null;

  /** Codigo do municipio no IBGE, 7 digitos. */
  @Column({ type: 'varchar', length: 7, nullable: true })
  codigoIbge: string | null;

  @Column({ type: 'varchar', length: 2, nullable: true })
  uf: string | null;

  @Column({ type: 'varchar', length: 160, nullable: true })
  endereco: string | null;

  @Column({ type: 'varchar', length: 10, nullable: true })
  numero: string | null;

  @Column({ type: 'varchar', length: 80, nullable: true })
  complemento: string | null;

  @Column({ type: 'varchar', length: 80, nullable: true })
  bairro: string | null;

  /** Telefones so com digitos, com DDD. */
  @Column({ type: 'varchar', length: 11, nullable: true })
  fone: string | null;

  @Column({ type: 'varchar', length: 11, nullable: true })
  celular: string | null;

  /** Sempre em minusculas. */
  @Column({ type: 'varchar', length: 160, nullable: true })
  email: string | null;

  @Column({ type: 'text', nullable: true })
  observacao: string | null;

  /** So fornecedor: o que ele vende. */
  @Column({ type: 'simple-array', nullable: true })
  fornece: CategoriaFornecedor[] | null;

  /** So fornecedor: pessoa com quem falar. */
  @Column({ type: 'varchar', length: 80, nullable: true })
  contato: string | null;

  /** So fornecedor: condicao de pagamento, ex.: "30 e 60 dias". */
  @Column({ type: 'varchar', length: 60, nullable: true })
  pagamento: string | null;

  @Column({ type: 'int', nullable: true })
  prazoEntregaDias: number | null;

  @CreateDateColumn()
  criadoEm: Date;

  @UpdateDateColumn()
  atualizadoEm: Date;
}

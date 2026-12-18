import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('usuarios')
export class Usuario {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 120 })
  nome: string;

  /** Sempre em minusculas. */
  @Column({ type: 'varchar', length: 160, unique: true })
  email: string;

  /** Hash bcrypt. Fora das consultas por padrao: so o login pede este campo. */
  @Column({ type: 'varchar', length: 100, select: false })
  senhaHash: string;

  /** So os digitos, com DDD. Vazio no usuario criado pelo ADMIN_EMAIL. */
  @Column({ type: 'varchar', length: 20, nullable: true })
  telefone: string | null;

  /** Quando aceitou os termos de uso no cadastro. */
  @Column({ type: Date, nullable: true })
  termosAceitosEm: Date | null;

  /** SHA-256 do token de "esqueci a senha". O token em si so vai no e-mail. */
  @Column({ type: 'varchar', length: 64, nullable: true, select: false })
  resetTokenHash: string | null;

  @Column({ type: Date, nullable: true, select: false })
  resetTokenExpiraEm: Date | null;

  @Column({ type: 'boolean', default: true })
  ativo: boolean;

  @CreateDateColumn()
  criadoEm: Date;

  @UpdateDateColumn()
  atualizadoEm: Date;
}

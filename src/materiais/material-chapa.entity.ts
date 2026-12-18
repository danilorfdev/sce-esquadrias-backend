import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { decimal } from './decimal';

/** Dados extras do grupo 03 (vidro, chapa, ACM). */
@Entity('materiais_chapa')
export class MaterialChapa {
  @PrimaryGeneratedColumn()
  id: number;

  /** Tamanho da chapa inteira, em mm. */
  @Column({ type: 'int' })
  larguraMm: number;

  @Column({ type: 'int' })
  alturaMm: number;

  /** Vira a variavel EV nas formulas dos modelos de esquadria. */
  @Column({ type: 'decimal', precision: 6, scale: 2, transformer: decimal })
  espessuraMm: number;

  /** Preco do m2. Valor da peca = (L/1000 x H/1000) x valorM2 x quantidade. */
  @Column({
    type: 'decimal',
    precision: 12,
    scale: 4,
    default: 0,
    transformer: decimal,
  })
  valorM2: number;

  /** Arredonda L e H para cima ao proximo multiplo de (fator x 10) mm no calculo de compra. */
  @Column({ type: 'int', default: 1 })
  arredondamentoCm: number;

  /** A peca pode girar na chapa (vidro sem desenho/veio). Reservado para o plano de corte. */
  @Column({ type: 'boolean', default: false })
  rotaciona: boolean;
}

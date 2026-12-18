import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { decimal } from './decimal';
import type { TipoSecao } from './grupos';

/** Dados extras do grupo 01 (perfil de aluminio). */
@Entity('materiais_perfil')
export class MaterialPerfil {
  @PrimaryGeneratedColumn()
  id: number;

  /** Comprimento da barra em mm. Base do aproveitamento de barras. */
  @Column({ type: 'int' })
  comprimentoBarraMm: number;

  /** Peso por metro em kg. Base do peso e do preco por kg. */
  @Column({ type: 'decimal', precision: 10, scale: 4, transformer: decimal })
  pesoMetroKg: number;

  @Column({ type: 'varchar', length: 1 })
  tipoSecao: TipoSecao;

  /** true = recebe a cor da esquadria (anodizacao/pintura). false = sempre natural. */
  @Column({ type: 'boolean', default: true })
  beneficiavel: boolean;

  @Column({
    type: 'decimal',
    precision: 12,
    scale: 4,
    default: 0,
    transformer: decimal,
  })
  valorAnodizado: number;

  @Column({
    type: 'decimal',
    precision: 12,
    scale: 4,
    default: 0,
    transformer: decimal,
  })
  valorPintado: number;

  /** Usado so quando tipoSecao = P: preco = metros x valor do metro. */
  @Column({
    type: 'decimal',
    precision: 12,
    scale: 4,
    default: 0,
    transformer: decimal,
  })
  valorMetro: number;
}

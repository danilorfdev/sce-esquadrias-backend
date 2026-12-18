import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  OneToMany,
} from 'typeorm';
import { Esquadria } from '../esquadrias/esquadria.entity';
import { decimal } from '../materiais/decimal';
import { Material } from '../materiais/material.entity';
import { ObraItemComponente } from './obra-item-componente.entity';
import { Obra } from './obra.entity';

const medida = { type: 'int', nullable: true } as const;
const constante = { type: 'varchar', length: 30, nullable: true } as const;
const dinheiro = {
  type: 'decimal',
  precision: 12,
  scale: 2,
  default: 0,
  transformer: decimal,
} as const;

/** Medidas auxiliares do item (A..Z menos as que tem outro uso). */
export const AUXILIARES = [
  'a',
  'b',
  'c',
  'd',
  'e',
  'f',
  'g',
  'i',
  'j',
  'x',
  'y',
  'z',
] as const;

/** Item da obra (CADOBRAS do SCE antigo): uma esquadria com as medidas do vao. */
@Entity('obras_itens')
export class ObraItem {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => Obra, (o) => o.itens, {
    onDelete: 'CASCADE',
    orphanedRowAction: 'delete',
  })
  obra: Obra;

  /** 10, 20, 30... como no SCE antigo. */
  @Column({ type: 'int' })
  numero: number;

  /** Codigo do vao na planta: J01, P02... */
  @Column({ type: 'varchar', length: 10, nullable: true })
  tipo: string | null;

  @Column({ type: 'int' })
  esquadriaId: number;

  @ManyToOne(() => Esquadria, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'esquadriaId' })
  esquadria: Esquadria;

  /** Modelo de contramarco calculado junto (ITENGRUPO_CM). */
  @Column({ type: 'int', nullable: true })
  contramarcoId: number | null;

  @ManyToOne(() => Esquadria, { onDelete: 'RESTRICT', nullable: true })
  @JoinColumn({ name: 'contramarcoId' })
  contramarco: Esquadria | null;

  @Column({ type: 'int', default: 1 })
  quantidade: number;

  /** L e H em mm. */
  @Column({ type: 'int' })
  largura: number;

  @Column({ type: 'int' })
  altura: number;

  @Column(medida) a: number | null;
  @Column(medida) b: number | null;
  @Column(medida) c: number | null;
  @Column(medida) d: number | null;
  @Column(medida) e: number | null;
  @Column(medida) f: number | null;
  @Column(medida) g: number | null;
  @Column(medida) i: number | null;
  @Column(medida) j: number | null;
  @Column(medida) x: number | null;
  @Column(medida) y: number | null;
  @Column(medida) z: number | null;

  /** Modulos horizontais (M) e verticais (N). */
  @Column(medida) m: number | null;
  @Column(medida) n: number | null;

  /** Constantes O, P, Q, R do item (nascem com as do modelo). Ex.: Q=10 escolhe o vidro, P=H/3. */
  @Column(constante) o: string | null;
  @Column(constante) p: string | null;
  @Column(constante) q: string | null;
  @Column(constante) r: string | null;

  /** Codigo da cor (cadastro de cores). Perfil beneficiavel recebe esta cor; o resto fica natural. */
  @Column({ type: 'varchar', length: 20, nullable: true })
  corCodigo: string | null;

  /** Vidro que entra no lugar do vidro generico do modelo (e da a variavel EV). */
  @Column({ type: 'int', nullable: true })
  vidroId: number | null;

  @ManyToOne(() => Material, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'vidroId' })
  vidro: Material | null;

  @Column({ type: 'varchar', length: 40, nullable: true })
  localizacao: string | null;

  /** Mao de obra de fabricacao: R$/kg ou horas (conforme os parametros). */
  @Column(dinheiro)
  maoObraFabricacao: number;

  /** Mao de obra de instalacao em R$/m2. */
  @Column(dinheiro)
  maoObraInstalacao: number;

  /** Acessorio extra em R$ por unidade (somado como valor agregado). */
  @Column(dinheiro)
  valorAcessorio: number;

  /** "Calcula este item (S/N)". */
  @Column({ type: 'boolean', default: true })
  calcula: boolean;

  @Column({ type: 'varchar', length: 120, nullable: true })
  observacao: string | null;

  /** Composicao propria do item (copiada do modelo e do contramarco). Vazia = usa o modelo. */
  @OneToMany(() => ObraItemComponente, (c) => c.item, { cascade: true })
  componentes: ObraItemComponente[];
}

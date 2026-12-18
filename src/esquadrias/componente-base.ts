import { Column, JoinColumn, ManyToOne } from 'typeorm';
import { Material } from '../materiais/material.entity';
import type { ClasseComponente } from './classes';

/**
 * Campos de uma linha de composicao: usados pela linha do modelo (EsquadriaComponente)
 * e pela copia que cada item de obra guarda (ObraItemComponente), como no SCE antigo.
 */
export abstract class ComponenteBase {
  /** CM, AL, AM, AI ou CH. */
  @Column({ type: 'varchar', length: 2 })
  classe: ClasseComponente;

  /** Ordem dentro da classe (NUMERADOR no SCE antigo). */
  @Column({ type: 'int' })
  ordem: number;

  @Column({ type: 'int', nullable: true })
  materialId: number | null;

  @ManyToOne(() => Material, { onDelete: 'RESTRICT', nullable: true })
  @JoinColumn({ name: 'materialId' })
  material: Material | null;

  /**
   * Codigo do material no SCE antigo quando ele nao existe no cadastro novo (linha importada orfa).
   * A linha fica guardada, mas precisa de um material para entrar no calculo.
   */
  @Column({ type: 'varchar', length: 30, nullable: true })
  materialCodigoAntigo: string | null;

  /** Expressao: 2, M+1, (L+H)*4. Vazia conta como 1. */
  @Column({ type: 'varchar', length: 40, nullable: true })
  quantidade: string | null;

  @Column({ type: 'varchar', length: 1, nullable: true })
  uso: string | null;

  /** Medida de corte em mm (perfil), largura (vidro) ou metros (acessorio por metro). */
  @Column({ type: 'varchar', length: 40, nullable: true })
  formula: string | null;

  @Column({ type: 'varchar', length: 1, nullable: true })
  uso2: string | null;

  /** Segunda medida: altura do vidro/chapa. */
  @Column({ type: 'varchar', length: 40, nullable: true })
  formula2: string | null;

  /** 45/45, 90/90, 45/90, 90/45: define o desconto da serra. */
  @Column({ type: 'varchar', length: 5, nullable: true })
  angulo: string | null;

  @Column({ type: 'varchar', length: 4, nullable: true })
  posicao: string | null;

  /** Se for falsa, a linha nao entra no calculo. Ex.: H>=1601 & H<=2600, EV<=5. */
  @Column({ type: 'varchar', length: 80, nullable: true })
  condicao: string | null;

  @Column({ type: 'varchar', length: 60, nullable: true })
  observacao: string | null;
}

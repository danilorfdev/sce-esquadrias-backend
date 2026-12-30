import { Column, Entity, PrimaryColumn, UpdateDateColumn } from 'typeorm';
import { decimal } from '../materiais/decimal';

const dinheiro = {
  type: 'decimal',
  precision: 12,
  scale: 2,
  default: 0,
  transformer: decimal,
} as const;
const percentual = {
  type: 'decimal',
  precision: 6,
  scale: 2,
  default: 0,
  transformer: decimal,
} as const;

/**
 * Parametros gerais do calculo (CADPARAM + CADTAXA do SCE antigo). Uma linha so, id 1.
 * Os valores de aluminio e o acrescimo de peso sao copiados para a obra quando ela e criada.
 */
@Entity('parametros')
export class Parametros {
  @PrimaryColumn({ type: 'int' })
  id: number;

  /** R$/kg do aluminio solido, tubular e solido ventilado. */
  @Column(dinheiro)
  valorKgSolido: number;

  @Column(dinheiro)
  valorKgTubular: number;

  @Column(dinheiro)
  valorKgVentilado: number;

  /** IPI de compra somado ao R$/kg do aluminio. */
  @Column(percentual)
  ipiCompraSolido: number;

  @Column(percentual)
  ipiCompraTubular: number;

  /** Impostos de venda (formacao de preco). */
  @Column(percentual)
  ipiVenda: number;

  @Column(percentual)
  icmsVenda: number;

  /** % somado ao peso dos perfis (perda/tolerancia de fabricacao). */
  @Column(percentual)
  acrescimoPeso: number;

  /** Desconto da lamina de serra, em mm, somado a medida do corte conforme o angulo. */
  @Column({ type: 'int', default: 0 })
  descontoSerra4545: number;

  @Column({ type: 'int', default: 0 })
  descontoSerra4590: number;

  @Column({ type: 'int', default: 0 })
  descontoSerra9090: number;

  @Column({ type: 'int', default: 0 })
  descontoSerraOutros: number;

  /** mm descontados da barra para o engate da anodizacao/pintura (aproveitamento de barras). */
  @Column({ type: 'int', default: 0 })
  descontoBarra: number;

  /** Mao de obra de fabricacao: K = por kg, H = por hora. */
  @Column({ type: 'varchar', length: 1, default: 'K' })
  maoObraPor: 'K' | 'H';

  /** Por kg sobre o peso L = liquido ou B = bruto. */
  @Column({ type: 'varchar', length: 1, default: 'L' })
  maoObraSobre: 'L' | 'B';

  @Column(dinheiro)
  valorHora: number;

  @Column(dinheiro)
  valorSucataKg: number;

  /** Otimizacao de barras: comprimentos especiais de / ate / variando de (mm). */
  @Column({ type: 'int', default: 0 })
  otimizacaoDe: number;

  @Column({ type: 'int', default: 0 })
  otimizacaoAte: number;

  @Column({ type: 'int', default: 0 })
  otimizacaoIntervalo: number;

  /** Taxas sobre a venda (%). */
  @Column(percentual)
  taxaTransporte: number;

  @Column(percentual)
  taxaFinanceira: number;

  @Column(percentual)
  taxaOutros: number;

  /** Empresa no cabecalho dos relatorios e da planilha de orcamento. Este e o nome fantasia. */
  @Column({ type: 'varchar', length: 80, nullable: true })
  empresaNome: string | null;

  @Column({ type: 'varchar', length: 20, nullable: true })
  empresaCnpj: string | null;

  /** Endereco em uma linha so, de antes dos campos separados. Vale enquanto eles estao vazios. */
  @Column({ type: 'varchar', length: 120, nullable: true })
  empresaEndereco: string | null;

  @Column({ type: 'varchar', length: 40, nullable: true })
  empresaTelefone: string | null;

  @Column({ type: 'varchar', length: 80, nullable: true })
  empresaEmail: string | null;

  @Column({ type: 'varchar', length: 160, nullable: true })
  empresaRazaoSocial: string | null;

  @Column({ type: 'varchar', length: 30, nullable: true })
  empresaInscricaoEstadual: string | null;

  @Column({ type: 'varchar', length: 120, nullable: true })
  empresaSite: string | null;

  @Column({ type: 'varchar', length: 9, nullable: true })
  empresaCep: string | null;

  @Column({ type: 'varchar', length: 160, nullable: true })
  empresaRua: string | null;

  @Column({ type: 'varchar', length: 10, nullable: true })
  empresaNumero: string | null;

  @Column({ type: 'varchar', length: 80, nullable: true })
  empresaComplemento: string | null;

  @Column({ type: 'varchar', length: 80, nullable: true })
  empresaBairro: string | null;

  @Column({ type: 'varchar', length: 80, nullable: true })
  empresaCidade: string | null;

  @Column({ type: 'varchar', length: 2, nullable: true })
  empresaUf: string | null;

  /** Data URL (PNG ou JPG). Fora das consultas por padrao: so GET /parametros/logo le este campo. */
  @Column({ type: 'text', nullable: true, select: false })
  empresaLogo: string | null;

  /** Texto padrao no rodape da planilha de orcamento (validade, condicoes...). */
  @Column({ type: 'text', nullable: true })
  observacoesOrcamento: string | null;

  @UpdateDateColumn()
  atualizadoEm: Date;
}

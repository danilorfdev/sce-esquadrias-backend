import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { MoreThanOrEqual, Repository } from 'typeorm';
import { ObraItem } from '../obras/obra-item.entity';
import { Obra } from '../obras/obra.entity';
import { hojeNoBrasil } from '../obras/situacao';

const MAIS_ORCADAS = 5;
const ESPERANDO = 10;

export interface MesDashboard {
  /** AAAA-MM */
  mes: string;
  orcado: number;
  aprovado: number;
}

export interface Dashboard {
  geradoEm: string;
  meses: number;
  totais: {
    orcado: number;
    aprovado: number;
    /** % do valor orcado que foi aprovado. Nulo sem orcamento no periodo. */
    percentualAprovado: number | null;
    /** Nulo sem obra aprovada no periodo. */
    valorMedioAprovado: number | null;
  };
  porMes: MesDashboard[];
  esquadrias: { id: number; descricao: string; unidades: number }[];
  /** Os mais antigos primeiro, de qualquer periodo. */
  esperando: {
    id: number;
    numero: string;
    nome: string;
    cliente: string | null;
    valor: number;
    enviadoEm: string;
    dias: number;
  }[];
  totalEsperando: number;
}

const centavos = (v: number): number => Math.round(v * 100) / 100;

/** Os ultimos "quantos" meses, do mais antigo ao mes do dia informado. */
export function mesesAte(dia: string, quantos: number): string[] {
  const [ano, mes] = dia.split('-').map(Number);
  return Array.from({ length: quantos }, (_, i) =>
    new Date(Date.UTC(ano, mes - quantos + i, 1)).toISOString().slice(0, 7),
  );
}

export const diasEntre = (de: string, ate: string): number =>
  Math.round((Date.parse(ate) - Date.parse(de)) / 86_400_000);

/**
 * Tudo e contado pelo mes do ENVIO: o aprovado de um mes e a parte aprovada do que foi enviado
 * nele, por isso nunca passa do orcado. Obra em elaboracao nao entra.
 */
@Injectable()
export class DashboardService {
  constructor(
    @InjectRepository(Obra) private readonly obras: Repository<Obra>,
    @InjectRepository(ObraItem) private readonly itens: Repository<ObraItem>,
  ) {}

  async obter(meses: number, completo = false): Promise<Dashboard> {
    const hoje = hojeNoBrasil();
    const lista = mesesAte(hoje, meses);
    const inicio = `${lista[0]}-01`;
    const [enviadas, esquadrias, [esperando, totalEsperando]] =
      await Promise.all([
        this.obras.find({
          select: {
            id: true,
            situacao: true,
            valorEnviado: true,
            enviadoEm: true,
          },
          where: { enviadoEm: MoreThanOrEqual(inicio) },
        }),
        this.maisOrcadas(inicio, completo ? undefined : MAIS_ORCADAS),
        this.obras.findAndCount({
          where: { situacao: 'enviado' },
          relations: { cliente: true },
          order: { enviadoEm: 'ASC', id: 'ASC' },
          take: completo ? undefined : ESPERANDO,
        }),
      ]);

    const porMes = new Map<string, MesDashboard>(
      lista.map((mes) => [mes, { mes, orcado: 0, aprovado: 0 }]),
    );
    let aprovadas = 0;
    for (const o of enviadas) {
      const mes = porMes.get(o.enviadoEm!.slice(0, 7));
      if (!mes) continue;
      mes.orcado += o.valorEnviado ?? 0;
      if (o.situacao === 'aprovado') {
        mes.aprovado += o.valorEnviado ?? 0;
        aprovadas++;
      }
    }
    const linhas = [...porMes.values()].map((m) => ({
      mes: m.mes,
      orcado: centavos(m.orcado),
      aprovado: centavos(m.aprovado),
    }));
    const orcado = centavos(linhas.reduce((t, m) => t + m.orcado, 0));
    const aprovado = centavos(linhas.reduce((t, m) => t + m.aprovado, 0));

    return {
      geradoEm: new Date().toISOString(),
      meses,
      totais: {
        orcado,
        aprovado,
        percentualAprovado:
          orcado > 0 ? Math.round((aprovado / orcado) * 100) : null,
        valorMedioAprovado: aprovadas ? centavos(aprovado / aprovadas) : null,
      },
      porMes: linhas,
      esquadrias,
      esperando: esperando.map((o) => ({
        id: o.id,
        numero: o.numero,
        nome: o.nome,
        cliente: o.cliente?.nome ?? o.nomeCliente,
        valor: o.valorEnviado ?? 0,
        enviadoEm: o.enviadoEm!,
        dias: diasEntre(o.enviadoEm!, hoje),
      })),
      totalEsperando,
    };
  }

  /** Unidades por modelo nas obras enviadas no periodo. Item fora do calculo nao foi orcado. */
  private async maisOrcadas(
    inicio: string,
    limite?: number,
  ): Promise<Dashboard['esquadrias']> {
    const linhas = await this.itens
      .createQueryBuilder('i')
      .innerJoin('i.obra', 'o')
      .innerJoin('i.esquadria', 'e')
      .select('e.id', 'id')
      .addSelect('e.descricao', 'descricao')
      .addSelect('SUM(i.quantidade)', 'unidades')
      .where('o.enviadoEm >= :inicio', { inicio })
      .andWhere('i.calcula = :sim', { sim: true })
      .groupBy('e.id')
      .addGroupBy('e.descricao')
      .getRawMany<{ id: number; descricao: string; unidades: string }>();
    return linhas
      .map((l) => ({
        id: Number(l.id),
        descricao: l.descricao,
        unidades: Number(l.unidades),
      }))
      .sort(
        (a, b) =>
          b.unidades - a.unidades || a.descricao.localeCompare(b.descricao),
      )
      .slice(0, limite);
  }
}

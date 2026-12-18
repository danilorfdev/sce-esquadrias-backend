import type { INestApplicationContext } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { join } from 'node:path';
import { Repository } from 'typeorm';
import {
  CLASSES,
  ClasseComponente,
  erroNaExpressao,
} from '../esquadrias/classes';
import { EsquadriaComponente } from '../esquadrias/esquadria-componente.entity';
import { Esquadria } from '../esquadrias/esquadria.entity';
import { Material } from '../materiais/material.entity';
import { lerBtrieve, RegistroAntigo } from './btrieve';
import { novaEtapa, RelatorioEtapa } from './relatorio';

const inteiro = (texto: string): number | null => {
  const n = Number(texto);
  return texto && Number.isFinite(n) ? Math.round(n) : null;
};
const ouNulo = (texto: string | undefined, maximo: number): string | null =>
  texto ? texto.toUpperCase().slice(0, maximo) : null;
const expressao = (texto: string | undefined, maximo: number): string | null =>
  texto
    ? texto.replace(/\s+/g, '').toUpperCase().slice(0, maximo) || null
    : null;

/** Linha antiga (ITENGRUP ou COMPOBRA, mesmo layout) nos campos da composicao nova. */
export function camposDaLinha(
  l: RegistroAntigo,
  classe: ClasseComponente,
  ordem: number,
  material: { id: number } | undefined,
) {
  return {
    classe,
    ordem,
    materialId: material?.id ?? null,
    materialCodigoAntigo: material ? null : l.COD_GR_ITEM.slice(0, 30),
    quantidade: expressao(l.QUANTIDADE, 40),
    uso: ouNulo(l.USO, 1),
    formula: expressao(l.FORMULA, 40),
    uso2: ouNulo(l.USO_2, 1),
    formula2: expressao(l.FORMULA_2, 40),
    angulo: ouNulo(l.ANGULO, 5),
    posicao: ouNulo(l.POSICAO, 4),
    condicao: l.COND_LOGICA ? l.COND_LOGICA.toUpperCase().slice(0, 80) : null,
    observacao: ouNulo(l.OBSERVACAO, 60),
  };
}

/**
 * Modelos de esquadria: CADITRED (cabecalho), ESQUAX01 (tolerancias) e ITENGRUP (linhas), na pasta LISTA.
 * Grava direto no banco, como estavam no SCE antigo: linha com problema entra e vai para o relatorio
 * (a tela de esquadrias cobra a correcao quando o modelo for alterado).
 * Precisa dos materiais importados antes: a linha acha o material pelo codigo antigo.
 */
export async function importarEsquadrias(
  app: INestApplicationContext,
  pasta: string,
  simular: boolean,
): Promise<RelatorioEtapa> {
  const lista = (arquivo: string) =>
    lerBtrieve(
      join(pasta, 'LISTA', `${arquivo}.BTR`),
      join(pasta, 'LISTA', `${arquivo}.VAR`),
    );
  const cabecalhos = lista('CADITRED');
  const tolerancias = new Map(lista('ESQUAX01').map((t) => [t.ESQUADRIA, t]));
  const linhasPorEsquadria = new Map<string, RegistroAntigo[]>();
  for (const l of lista('ITENGRUP')) {
    const codigo = l.COD_ITENGRP_RED;
    linhasPorEsquadria.set(codigo, [
      ...(linhasPorEsquadria.get(codigo) ?? []),
      l,
    ]);
  }

  const relatorio = novaEtapa('esquadrias', cabecalhos.length);
  const repositorio = app.get<Repository<Esquadria>>(
    getRepositoryToken(Esquadria),
  );
  const materiais = app.get<Repository<Material>>(getRepositoryToken(Material));
  const materialPorCodigoAntigo = new Map(
    (
      await materiais.find({
        select: { id: true, codigoAntigo: true, grupo: true },
      })
    )
      .filter((m) => m.codigoAntigo)
      .map((m) => [m.codigoAntigo as string, m]),
  );
  const existentes = new Set(
    (await repositorio.find({ select: { codigo: true } })).map((e) => e.codigo),
  );
  const usados = new Set(cabecalhos.map((c) => c.NUM_ITEM_GRP));

  // Linhas de esquadria que nao tem cabecalho: o SCE antigo nem mostra. Ficam so no relatorio.
  for (const [codigo, linhas] of linhasPorEsquadria) {
    if (!usados.has(codigo)) {
      relatorio.avisos.push({
        codigoAntigo: codigo,
        codigo,
        descricao: '',
        motivo: `${linhas.length} linha(s) sem cabeçalho da esquadria: não importadas`,
      });
    }
  }

  for (const cab of cabecalhos) {
    const codigo = cab.NUM_ITEM_GRP.toUpperCase();
    const descricao = (cab.DESC_ESQUADRIA || codigo).toUpperCase().slice(0, 60);
    const linha = {
      codigoAntigo: cab.NUM_ITEM_GRP,
      codigo,
      descricao,
      motivo: '',
    };
    if (existentes.has(codigo)) {
      relatorio.pulados.push({ ...linha, motivo: 'já existe' });
      continue;
    }
    const avisar = (motivo: string) =>
      relatorio.avisos.push({ ...linha, motivo });

    const tol = tolerancias.get(cab.NUM_ITEM_GRP);
    const larguraMin = inteiro(tol?.LARGURA_MIN ?? '');
    const larguraMax = inteiro(tol?.LARGURA_MAX ?? '');
    const alturaMin = inteiro(tol?.ALTURA_MIN ?? '');
    const alturaMax = inteiro(tol?.ALTURA_MAX ?? '');
    if (larguraMin !== null && larguraMax !== null && larguraMax < larguraMin) {
      avisar('largura máxima menor que a mínima');
    }
    if (alturaMin !== null && alturaMax !== null && alturaMax < alturaMin) {
      avisar('altura máxima menor que a mínima');
    }

    for (const c of ['O', 'P', 'Q', 'R']) {
      const erro = erroNaExpressao(expressao(cab[c], 30));
      if (erro) avisar(`constante ${c} "${cab[c]}": ${erro}`);
    }

    const ordem = new Map<string, number>();
    const componentes = (linhasPorEsquadria.get(cab.NUM_ITEM_GRP) ?? [])
      .map((l) => ({
        l,
        classe: l.COD_ITEN_GRUPO.slice(-2) as ClasseComponente,
      }))
      .filter(({ l, classe }) => {
        if (CLASSES.includes(classe)) return true;
        avisar(
          `linha com classe desconhecida "${classe}" (${l.COD_GR_ITEM}): não importada`,
        );
        return false;
      })
      .sort(
        (a, b) =>
          CLASSES.indexOf(a.classe) - CLASSES.indexOf(b.classe) ||
          Number(a.l.NUMERADOR) - Number(b.l.NUMERADOR),
      )
      .map(({ l, classe }) => {
        const material = materialPorCodigoAntigo.get(l.COD_GR_ITEM);
        if (!material)
          avisar(
            `material ${l.COD_GR_ITEM} não existe no cadastro (classe ${classe})`,
          );
        const c = camposDaLinha(
          l,
          classe,
          (ordem.get(classe) ?? 0) + 1,
          material,
        );
        ordem.set(classe, c.ordem);
        for (const campo of ['quantidade', 'formula', 'formula2'] as const) {
          const erro = erroNaExpressao(c[campo]);
          if (erro)
            avisar(`${campo} "${c[campo]}" (${l.COD_GR_ITEM}): ${erro}`);
        }
        return Object.assign(new EsquadriaComponente(), c);
      });

    if (!simular) {
      await repositorio.save(
        repositorio.create({
          codigo,
          descricao,
          serie: (cab.SERIE || 'SEM SÉRIE').toUpperCase().slice(0, 10),
          elevacao: ouNulo(cab.NOME_DESENHO, 8),
          o: expressao(cab.O, 30),
          p: expressao(cab.P, 30),
          q: expressao(cab.Q, 30),
          r: expressao(cab.R, 30),
          larguraMin,
          larguraMax,
          alturaMin,
          alturaMax,
          ipiPercentual: Number(cab.IPI) || 0,
          ativo: true,
          observacoes: null,
          componentes,
        }),
      );
    }
    relatorio.importados.push({
      ...linha,
      motivo: `${componentes.length} linhas`,
    });
  }
  return relatorio;
}

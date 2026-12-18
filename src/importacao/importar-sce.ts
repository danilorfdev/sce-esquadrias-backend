/**
 * Importa o cadastro do SCE antigo (pasta MDQ) para o banco do .env.
 *
 *   npm run importar:sce -- "C:\caminho\MDQ"                      tudo
 *   npm run importar:sce -- "C:\caminho\MDQ" --simular            so confere, nao grava nada
 *   npm run importar:sce -- "C:\caminho\MDQ" --so=obras           uma etapa so (cadastros | materiais | esquadrias | obras)
 *
 * Pode rodar de novo: o que ja existe e pulado. As esquadrias precisam dos materiais importados antes.
 */
import { NestFactory } from '@nestjs/core';
import { writeFileSync } from 'node:fs';
import { AppModule } from '../app.module';
import { importarEsquadrias } from './importar-esquadrias';
import { importarMateriais } from './importar-materiais';
import { importarCadastros, importarObras } from './importar-obras';
import type { RelatorioEtapa } from './relatorio';

/** Na ordem: as obras usam cores, esquadrias e materiais. */
const ETAPAS = ['cadastros', 'materiais', 'esquadrias', 'obras'];

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const pasta = args.find((a) => !a.startsWith('--'));
  const simular = args.includes('--simular');
  const so = args.find((a) => a.startsWith('--so='))?.slice(5);
  if (!pasta || (so && !ETAPAS.includes(so))) {
    console.error(
      `Uso: npm run importar:sce -- "C:\\...\\MDQ" [--simular] [--so=${ETAPAS.join('|')}]`,
    );
    process.exit(1);
  }

  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error'],
  });
  const etapas: RelatorioEtapa[] = [];
  const roda = (etapa: string) => !so || so === etapa;
  if (simular && !so) {
    console.log(
      'Simulação: cada etapa confere com o que já está no banco (as anteriores não gravam).',
    );
  }
  if (roda('cadastros'))
    etapas.push(await importarCadastros(app, pasta, simular));
  if (roda('materiais'))
    etapas.push(await importarMateriais(app, pasta, simular));
  if (roda('esquadrias'))
    etapas.push(await importarEsquadrias(app, pasta, simular));
  if (roda('obras')) etapas.push(await importarObras(app, pasta, simular));
  await app.close();

  for (const e of etapas) {
    console.log(
      `\n${e.etapa.toUpperCase()}: ${e.lidos} lidos. ${simular ? 'Seriam importados' : 'Importados'}: ` +
        `${e.importados.length}. Já existiam: ${e.pulados.length}. Recusados: ${e.recusados.length}. ` +
        `Para conferir: ${e.avisos.length}.`,
    );
    for (const r of e.recusados)
      console.log(`  RECUSADO ${r.codigo} (${r.descricao}): ${r.motivo}`);
  }
  const arquivo = `importacao-sce${simular ? '-simulacao' : ''}.json`;
  writeFileSync(
    arquivo,
    JSON.stringify(
      { data: new Date().toISOString(), pasta, simular, etapas },
      null,
      2,
    ),
  );
  console.log(`\nRelatório completo em ${arquivo}.`);
}

void main();

import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { DataSourceOptions } from 'typeorm';

/** O SQLite nao cria a pasta do arquivo sozinho. */
export function garantirPastaDoBanco(opcoes: DataSourceOptions): void {
  if (opcoes.type === 'better-sqlite3' && opcoes.database !== ':memory:') {
    mkdirSync(dirname(opcoes.database), { recursive: true });
  }
}

type Env = Record<string, string | undefined>;

const ligado = (valor: string | undefined, padrao: boolean): boolean =>
  valor === undefined || valor === ''
    ? padrao
    : ['1', 'true', 'sim'].includes(valor.toLowerCase());

/**
 * Opcoes do TypeORM lidas do ambiente. Usadas pelo Nest (app.module.ts) e
 * pela CLI de migrations (data-source.ts), para as duas verem o mesmo banco.
 *
 * DB_TYPE=sqlite (padrao, arquivo local) ou DB_TYPE=postgres.
 * Conexao: DB_HOST, DB_PORT, DB_USER, DB_PASS e DB_NAME.
 */
export function databaseOptions(env: Env = process.env): DataSourceOptions {
  const producao = env.NODE_ENV === 'production';
  const comum = {
    entities: [join(__dirname, '..', '**', '*.entity.{ts,js}')],
    migrations: [join(__dirname, '..', 'migrations', '*.{ts,js}')],
    // Em desenvolvimento o schema acompanha as entidades. Em producao, so migrations.
    synchronize: ligado(env.DB_SYNCHRONIZE, !producao),
    migrationsRun: ligado(env.DB_MIGRATIONS_RUN, producao),
    logging: ligado(env.DB_LOGGING, false),
  };

  if ((env.DB_TYPE ?? 'sqlite') === 'postgres') {
    return {
      ...comum,
      type: 'postgres',
      ...(env.DATABASE_URL
        ? { url: env.DATABASE_URL }
        : {
            host: env.DB_HOST ?? 'localhost',
            port: Number(env.DB_PORT ?? 5432),
            username: env.DB_USER ?? 'postgres',
            password: env.DB_PASS ?? '',
            database: env.DB_NAME ?? 'sce_esquadrias',
          }),
      ssl: ligado(env.DB_SSL, false) ? { rejectUnauthorized: false } : false,
    };
  }

  return {
    ...comum,
    type: 'better-sqlite3',
    database: env.DB_NAME ?? 'dados/sce.sqlite',
  };
}

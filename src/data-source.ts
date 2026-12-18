import { existsSync } from 'node:fs';
import { DataSource } from 'typeorm';
import {
  databaseOptions,
  garantirPastaDoBanco,
} from './config/database.config';

// Usado so pela CLI do TypeORM (npm run migration:*). O Nest le o .env pelo ConfigModule.
if (existsSync('.env')) process.loadEnvFile('.env');

const opcoes = databaseOptions();
garantirPastaDoBanco(opcoes);

export default new DataSource(opcoes);

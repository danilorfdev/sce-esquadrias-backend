import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { configurarApp } from './app.setup';
import {
  databaseOptions,
  garantirPastaDoBanco,
} from './config/database.config';
import { CAMINHO_SWAGGER, configurarSwagger } from './swagger';

async function bootstrap() {
  const producao = process.env.NODE_ENV === 'production';
  if (!producao) {
    try {
      process.loadEnvFile('.env');
    } catch {
      // Sem .env valem os padroes de database.config.ts.
    }
  }

  const banco = databaseOptions();
  garantirPastaDoBanco(banco);

  const app = await NestFactory.create(AppModule);
  configurarApp(app);

  // Em producao a documentacao so abre com SWAGGER_ENABLED=true.
  const swagger = (process.env.SWAGGER_ENABLED ?? String(!producao)) === 'true';
  if (swagger) configurarSwagger(app);

  const porta = Number(process.env.PORT ?? 3000);
  await app.listen(porta);

  const logger = new Logger('Bootstrap');
  logger.log(`API em http://localhost:${porta}/api (banco: ${banco.type})`);
  if (swagger) {
    logger.log(`Swagger em http://localhost:${porta}/${CAMINHO_SWAGGER}`);
  }
}
void bootstrap();

import { INestApplication, ValidationPipe } from '@nestjs/common';

/** Configuracao comum ao servidor (main.ts) e aos testes e2e. */
export function configurarApp(app: INestApplication): void {
  app.setGlobalPrefix('api');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.enableCors({
    origin: (process.env.CORS_ORIGIN ?? 'http://localhost:4200')
      .split(',')
      .map((origem) => origem.trim()),
    credentials: true,
  });
}

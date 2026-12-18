import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

export const CAMINHO_SWAGGER = 'api/docs';

/** Publica a documentacao em /api/docs (tela) e /api/docs-json (OpenAPI). */
export function configurarSwagger(app: INestApplication): void {
  const config = new DocumentBuilder()
    .setTitle('SCE Esquadrias API')
    .setDescription(
      'Faça login em POST /api/auth/login, clique em Authorize e cole o accessToken.',
    )
    .setVersion('0.1.0')
    .addBearerAuth()
    // O guard JWT e global, entao o cadeado vale para todas as rotas.
    .addSecurityRequirements('bearer')
    .build();

  SwaggerModule.setup(
    CAMINHO_SWAGGER,
    app,
    () => SwaggerModule.createDocument(app, config),
    {
      jsonDocumentUrl: `${CAMINHO_SWAGGER}-json`,
      customSiteTitle: 'SCE Esquadrias API',
      swaggerOptions: { persistAuthorization: true },
    },
  );
}

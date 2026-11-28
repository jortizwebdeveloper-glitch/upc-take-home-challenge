import { type INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

export const DOCS_PATH = 'docs';

export function setupSwagger(
  app: INestApplication,
  refreshCookieName: string,
): void {
  const config = new DocumentBuilder()
    .setTitle('API · Catálogo de Productos UPC')
    .setDescription(
      'Catálogo de productos con código UPC. Todas las fechas usan el formato YYYY-MM-DDTHH:mm:ssZ (UTC).',
    )
    .setVersion('1.0')
    .addBearerAuth()
    .addCookieAuth(refreshCookieName, undefined, refreshCookieName)
    .build();

  const document = SwaggerModule.createDocument(app, config);

  SwaggerModule.setup(DOCS_PATH, app, document, {
    jsonDocumentUrl: `${DOCS_PATH}/json`,
    raw: ['json'],
  });
}

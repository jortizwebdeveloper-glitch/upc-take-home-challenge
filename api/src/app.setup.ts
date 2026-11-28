import { type INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import cookieParser from 'cookie-parser';
import { type TypedConfigService } from './core/config/app-config';
import { AllExceptionsFilter } from './core/errors/all-exceptions.filter';
import { createValidationPipe } from './core/errors/validation';
import { requestLogger } from './core/http/request-logger.middleware';
import { securityHeaders } from './core/http/security-headers';
import { DOCS_PATH, setupSwagger } from './core/http/swagger';
import { REFRESH_COOKIE } from './modules/auth/refresh-cookie';
import { HEALTH_PATH } from './modules/health/health.controller';

export function configureApp(app: INestApplication): void {
  const config = app.get<TypedConfigService>(ConfigService);

  app.use(requestLogger({ quietPaths: [`/${HEALTH_PATH}`] }));
  app.use(securityHeaders(DOCS_PATH));
  app.use(cookieParser());
  app.enableCors({
    origin: config.get('CORS_ORIGINS', { infer: true }),
    credentials: true,
  });
  app.useGlobalPipes(createValidationPipe());
  app.useGlobalFilters(new AllExceptionsFilter());
  app.enableShutdownHooks();
  setupSwagger(app, REFRESH_COOKIE);
}

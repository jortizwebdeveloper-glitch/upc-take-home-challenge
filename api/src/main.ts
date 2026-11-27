import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { configureApp } from './app.setup';
import { type TypedConfigService } from './core/config/app-config';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  configureApp(app);

  const config = app.get<TypedConfigService>(ConfigService);
  await app.listen(config.get('API_PORT', { infer: true }));
}

void bootstrap();

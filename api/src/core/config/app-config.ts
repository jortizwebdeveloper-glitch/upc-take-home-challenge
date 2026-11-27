import { ConfigModule, type ConfigService } from '@nestjs/config';
import { type EnvironmentVariables, validateEnv } from './env.validation';

export type TypedConfigService = ConfigService<EnvironmentVariables, true>;

export const AppConfigModule = ConfigModule.forRoot({
  isGlobal: true,
  cache: true,
  envFilePath: '../.env',
  validate: validateEnv,
});

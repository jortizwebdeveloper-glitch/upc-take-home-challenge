import 'reflect-metadata';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { DataSource } from 'typeorm';
import { validateEnv } from '../config/env.validation';
import {
  baseDataSourceOptions,
  ENTITIES_GLOB,
  MIGRATIONS_GLOB,
} from './database.options';

const envFile = resolve(process.cwd(), '..', '.env');
if (existsSync(envFile)) {
  process.loadEnvFile(envFile);
}

const { DATABASE_URL } = validateEnv(process.env);

export default new DataSource({
  ...baseDataSourceOptions(DATABASE_URL),
  entities: [ENTITIES_GLOB],
  migrations: [MIGRATIONS_GLOB],
});

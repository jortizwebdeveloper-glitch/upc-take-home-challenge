import 'reflect-metadata';
import { DataSource } from 'typeorm';
import {
  baseDataSourceOptions,
  MIGRATIONS_GLOB,
} from '../../src/core/database/database.options';
import { startPostgres } from './postgres-container';

export default async function globalSetup(): Promise<void> {
  const container = await startPostgres();
  const url = container.getConnectionUri();

  const dataSource = new DataSource({
    ...baseDataSourceOptions(url),
    migrations: [MIGRATIONS_GLOB],
  });

  await dataSource.initialize();
  try {
    await dataSource.runMigrations({ transaction: 'each' });
  } finally {
    await dataSource.destroy();
  }

  process.env.DATABASE_URL = url;
}

import { extname, join } from 'node:path';
import { type PostgresDataSourceOptions } from 'typeorm/driver/postgres/PostgresDataSourceOptions';

const extension = extname(__filename);

export const ENTITIES_GLOB = join(
  __dirname,
  '..',
  '..',
  '**',
  `*.entity${extension}`,
);

export const MIGRATIONS_GLOB = join(__dirname, 'migrations', `*${extension}`);

export function baseDataSourceOptions(url: string): PostgresDataSourceOptions {
  return {
    type: 'postgres',
    url,
    applicationName: 'productos-upc-api',
    synchronize: false,
    migrationsRun: false,
    logging: false,
    extra: { options: '-c TimeZone=UTC' },
  };
}

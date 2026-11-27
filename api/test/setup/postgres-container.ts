import {
  PostgreSqlContainer,
  type StartedPostgreSqlContainer,
} from '@testcontainers/postgresql';

const POSTGRES_IMAGE = 'postgres:16-alpine';
export const TEST_DATABASE = 'productos_upc_test';

const holder = globalThis as typeof globalThis & {
  postgresContainer?: StartedPostgreSqlContainer;
};

export async function startPostgres(): Promise<StartedPostgreSqlContainer> {
  const container = await new PostgreSqlContainer(POSTGRES_IMAGE)
    .withDatabase(TEST_DATABASE)
    .withEnvironment({ TZ: 'UTC', PGTZ: 'UTC' })
    .start();

  holder.postgresContainer = container;
  return container;
}

export async function stopPostgres(): Promise<void> {
  await holder.postgresContainer?.stop();
  holder.postgresContainer = undefined;
}

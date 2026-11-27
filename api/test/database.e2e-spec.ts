import { type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { TEST_DATABASE } from './setup/postgres-container';

describe('Database (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication({ logger: false });
    await app.init();
    dataSource = app.get(DataSource);
  });

  afterAll(async () => {
    await app.close();
  });

  it('connects to the ephemeral container instead of the .env database', async () => {
    const [row] = await dataSource.query<{ database: string }[]>(
      'SELECT current_database() AS database',
    );

    expect(row?.database).toBe(TEST_DATABASE);
  });

  it('runs every session in UTC', async () => {
    const [row] = await dataSource.query<{ timezone: string }[]>(
      "SELECT current_setting('TimeZone') AS timezone",
    );

    expect(row?.timezone).toBe('UTC');
  });

  it('has applied the migrations before the tests start', async () => {
    const [row] = await dataSource.query<{ table: string | null }[]>(
      "SELECT to_regclass('public.migrations')::text AS table",
    );

    expect(row?.table).toBe('migrations');
  });

  it('never synchronizes the schema from the entities', () => {
    expect(dataSource.options.synchronize).toBe(false);
  });
});

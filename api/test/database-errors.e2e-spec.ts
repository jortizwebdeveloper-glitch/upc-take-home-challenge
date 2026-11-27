import 'reflect-metadata';
import { DataSource, type QueryRunner } from 'typeorm';
import { baseDataSourceOptions } from '../src/core/database/database.options';
import { readConstraintViolation } from '../src/core/errors/database-errors';

describe('readConstraintViolation against PostgreSQL (e2e)', () => {
  let dataSource: DataSource;
  let queryRunner: QueryRunner;

  beforeAll(async () => {
    dataSource = new DataSource(
      baseDataSourceOptions(process.env.DATABASE_URL ?? ''),
    );
    await dataSource.initialize();
    queryRunner = dataSource.createQueryRunner();
    await queryRunner.query(
      'CREATE TEMP TABLE parents (code text CONSTRAINT pk_parents PRIMARY KEY)',
    );
    await queryRunner.query(
      `CREATE TEMP TABLE children (
         code text CONSTRAINT uq_children_code UNIQUE,
         parent_code text CONSTRAINT fk_children_parent REFERENCES parents (code)
       )`,
    );
    await queryRunner.query("INSERT INTO parents VALUES ('P')");
    await queryRunner.query("INSERT INTO children VALUES ('C', 'P')");
  });

  afterAll(async () => {
    await queryRunner.release();
    await dataSource.destroy();
  });

  async function violationOf(sql: string): Promise<unknown> {
    try {
      await queryRunner.query(sql);
    } catch (error) {
      return readConstraintViolation(error);
    }
    throw new Error(`Expected the query to fail: ${sql}`);
  }

  it('reads a unique violation from the real driver error', async () => {
    await expect(
      violationOf("INSERT INTO children VALUES ('C', 'P')"),
    ).resolves.toEqual({ sqlState: '23505', constraint: 'uq_children_code' });
  });

  it('reads a foreign key violation from the real driver error', async () => {
    await expect(
      violationOf("INSERT INTO children VALUES ('D', 'MISSING')"),
    ).resolves.toEqual({
      sqlState: '23503',
      constraint: 'fk_children_parent',
    });
  });

  it('ignores errors that are not constraint violations', async () => {
    await expect(
      violationOf('SELECT * FROM table_that_does_not_exist'),
    ).resolves.toBeNull();
  });
});

import { type INestApplication } from '@nestjs/common';
import request from 'supertest';
import { type App } from 'supertest/types';
import { DataSource, QueryFailedError } from 'typeorm';
import { createTestApp } from './utils/create-test-app';
import { resetDatabase } from './utils/reset-database';
import { loginAs } from './utils/session';

describe('Catalog (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let managerToken: string;
  let adminToken: string;

  const get = (path: string, token?: string): request.Test => {
    const call = request(app.getHttpServer()).get(path);
    return token ? call.set('Authorization', `Bearer ${token}`) : call;
  };

  async function violationOf(sql: string): Promise<{
    code: unknown;
    constraint: unknown;
  }> {
    try {
      await dataSource.query(sql);
    } catch (error) {
      if (error instanceof QueryFailedError) {
        const { code, constraint } = error.driverError as {
          code?: unknown;
          constraint?: unknown;
        };
        return { code, constraint };
      }
      throw error;
    }
    throw new Error(`Expected the query to fail: ${sql}`);
  }

  beforeAll(async () => {
    app = await createTestApp();
    dataSource = app.get(DataSource);
    await resetDatabase(dataSource);
    managerToken = await loginAs(app, 'manager');
    adminToken = await loginAs(app, 'admin');
    await dataSource.query(
      "INSERT INTO categories (code) VALUES ('LAC'), ('BEB'), ('SNK')",
    );
    await dataSource.query(
      `INSERT INTO subcategories (code, category_code) VALUES
         ('LAC-YOG', 'LAC'), ('BEB-ENE', 'BEB'), ('LAC-LEC', 'LAC')`,
    );
  });

  afterAll(async () => {
    await app.close();
  });

  it('requires a session', async () => {
    await get('/categories').expect(401);
    await get('/categories/LAC/subcategories').expect(401);
  });

  it.each(['manager', 'admin'] as const)(
    'lets the %s list the categories ordered by code',
    async (role) => {
      const token = role === 'manager' ? managerToken : adminToken;

      const response = await get('/categories', token).expect(200);

      expect(response.body).toEqual([
        { code: 'BEB' },
        { code: 'LAC' },
        { code: 'SNK' },
      ]);
    },
  );

  it('lists only the subcategories of the category, ordered by code', async () => {
    const response = await get(
      '/categories/LAC/subcategories',
      managerToken,
    ).expect(200);

    expect(response.body).toEqual([
      { code: 'LAC-LEC', categoryCode: 'LAC' },
      { code: 'LAC-YOG', categoryCode: 'LAC' },
    ]);
  });

  it('accepts the category code in lowercase', async () => {
    const response = await get(
      '/categories/lac/subcategories',
      managerToken,
    ).expect(200);

    expect(response.body).toHaveLength(2);
  });

  it('answers an empty list for a category without subcategories', async () => {
    await expect(
      get('/categories/SNK/subcategories', managerToken).expect(200),
    ).resolves.toMatchObject({ body: [] });
  });

  it('answers 404 NO_ENCONTRADO for an unknown category', async () => {
    const response = await get(
      '/categories/XYZ/subcategories',
      managerToken,
    ).expect(404);

    expect(response.body).toMatchObject({ code: 'NO_ENCONTRADO' });
  });

  describe('database constraints', () => {
    it('rejects a subcategory of an unknown category', async () => {
      await expect(
        violationOf(
          "INSERT INTO subcategories (code, category_code) VALUES ('XYZ-ABC', 'XYZ')",
        ),
      ).resolves.toEqual({
        code: '23503',
        constraint: 'fk_subcategories_category',
      });
    });

    it.each([
      [
        "INSERT INTO categories (code) VALUES ('lac')",
        'ck_categories_code_normalized',
      ],
      [
        "INSERT INTO categories (code) VALUES (' PAN')",
        'ck_categories_code_normalized',
      ],
      [
        "INSERT INTO subcategories (code, category_code) VALUES ('lac-yog2', 'LAC')",
        'ck_subcategories_code_normalized',
      ],
    ])('rejects %s with %s', async (sql, constraint) => {
      await expect(violationOf(sql)).resolves.toEqual({
        code: '23514',
        constraint,
      });
    });

    it('keeps the composite unique key that products will reference', async () => {
      const [row] = await dataSource.query<{ definition: string }[]>(
        `SELECT pg_get_constraintdef(oid) AS definition
           FROM pg_constraint WHERE conname = 'uq_subcategories_category_code'`,
      );

      expect(row?.definition).toBe('UNIQUE (category_code, code)');
    });
  });
});

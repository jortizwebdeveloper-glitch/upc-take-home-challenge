import { type INestApplication } from '@nestjs/common';
import request from 'supertest';
import { type App } from 'supertest/types';
import { DataSource, QueryFailedError } from 'typeorm';
import { createTestApp } from './utils/create-test-app';
import { resetDatabase } from './utils/reset-database';
import { loginAs } from './utils/session';

const MILK = {
  upcCode: '010433218194',
  upcDescription: 'Leche Entera 1L',
  categoryCode: 'LAC',
  subcategoryCode: 'LAC-LEC',
};
const UTC_FORMAT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;

interface ProductBody {
  id: number;
  dateAdded: string;
  updatedDate: string;
}

describe('Products (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let admin: string;
  let manager: string;

  const call = (
    method: 'get' | 'post' | 'put' | 'delete',
    path: string,
    token?: string,
  ): request.Test => {
    const test = request(app.getHttpServer())[method](path);
    return token ? test.set('Authorization', `Bearer ${token}`) : test;
  };

  const createMilk = async (body: object = MILK): Promise<ProductBody> =>
    (await call('post', '/products', admin).send(body).expect(201))
      .body as ProductBody;

  async function violationOf(sql: string): Promise<unknown> {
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
    admin = await loginAs(app, 'admin');
    manager = await loginAs(app, 'manager');
  });

  beforeEach(async () => {
    await resetDatabase(dataSource, { keep: ['users', 'refresh_tokens'] });
    await dataSource.query("INSERT INTO categories VALUES ('LAC'), ('BEB')");
    await dataSource.query(
      "INSERT INTO subcategories VALUES ('LAC-LEC', 'LAC'), ('BEB-ENE', 'BEB')",
    );
  });

  afterAll(async () => {
    await app.close();
  });

  it('requires a session on every route', async () => {
    await call('get', '/products').expect(401);
    await call('get', '/products/1').expect(401);
    await call('post', '/products').send(MILK).expect(401);
    await call('put', '/products/1').send(MILK).expect(401);
    await call('delete', '/products/1').expect(401);
  });

  it('creates a product with 201, Location and audit fixed by the server', async () => {
    const response = await call('post', '/products', admin)
      .send({
        ...MILK,
        addedBy: 'hacker',
        dateAdded: '2000-01-01T00:00:00Z',
        id: 999,
      })
      .expect(201);

    const body = response.body as ProductBody;
    expect(response.headers.location).toBe(`/products/${body.id}`);
    expect(response.body).toMatchObject({
      ...MILK,
      addedBy: 'admin@prueba.local',
      modifiedBy: 'admin@prueba.local',
    });
    expect(body.id).not.toBe(999);
    expect(body.dateAdded).toMatch(UTC_FORMAT);
    expect(body.dateAdded).not.toBe('2000-01-01T00:00:00Z');
    expect(body.updatedDate).toBe(body.dateAdded);
  });

  it('lets the manager read but never write', async () => {
    const milk = await createMilk();

    await call('get', '/products', manager).expect(200);
    await call('get', `/products/${milk.id}`, manager).expect(200);
    for (const [method, path] of [
      ['post', '/products'],
      ['put', `/products/${milk.id}`],
      ['delete', `/products/${milk.id}`],
    ] as const) {
      const response = await call(method, path, manager).send(MILK).expect(403);
      expect(response.body).toMatchObject({ code: 'SIN_PERMISO' });
    }
    await call('get', `/products/${milk.id}`, manager).expect(200);
  });

  it('answers 409 UPC_DUPLICADO for an active UPC', async () => {
    await createMilk();

    const response = await call('post', '/products', admin)
      .send({ ...MILK, upcDescription: 'Otra leche' })
      .expect(409);

    expect(response.body).toMatchObject({
      code: 'UPC_DUPLICADO',
      errors: [{ field: 'upcCode', code: 'UPC_DUPLICADO' }],
    });
  });

  it('returns field errors with the codes of the load report', async () => {
    const response = await call('post', '/products', admin)
      .send({
        upcCode: '10433218194',
        upcDescription: 'Leche',
        categoryCode: 'BEB',
        subcategoryCode: 'LAC-LEC',
      })
      .expect(400);

    expect(response.body).toMatchObject({
      code: 'VALIDACION',
      errors: [
        {
          field: 'upcCode',
          code: 'UPC_FORMATO_INVALIDO',
          message:
            'Tiene 11 dígitos. Con un cero a la izquierda sería 010433218194.',
        },
        { field: 'subcategoryCode', code: 'SUBCATEGORIA_NO_PERTENECE' },
      ],
    });
  });

  it('updates keeping the creation audit', async () => {
    const milk = await createMilk();

    const response = await call('put', `/products/${milk.id}`, admin)
      .send({ ...MILK, upcDescription: 'Leche Entera 1 Litro' })
      .expect(200);

    expect(response.body).toMatchObject({
      upcDescription: 'Leche Entera 1 Litro',
      dateAdded: milk.dateAdded,
      addedBy: 'admin@prueba.local',
      modifiedBy: 'admin@prueba.local',
    });
  });

  it('soft deletes leaving a record, hides the product and frees its UPC', async () => {
    const milk = await createMilk();

    await call('delete', `/products/${milk.id}`, admin).expect(204);

    const [row] = await dataSource.query<
      { deleted_by: string; deleted: boolean }[]
    >(
      'SELECT deleted_by, deleted_at IS NOT NULL AS deleted FROM products WHERE id = $1',
      [milk.id],
    );
    expect(row).toEqual({ deleted_by: 'admin@prueba.local', deleted: true });
    await call('get', `/products/${milk.id}`, admin).expect(404);
    await call('delete', `/products/${milk.id}`, admin).expect(404);
    await expect(
      call('get', '/products', admin).expect(200),
    ).resolves.toMatchObject({ body: [] });
    await createMilk();
  });

  it('lists the active products ordered by description', async () => {
    await createMilk({ ...MILK, upcDescription: 'Zumo' });
    await createMilk({
      upcCode: '036000291452',
      upcDescription: 'Agua',
      categoryCode: 'BEB',
      subcategoryCode: 'BEB-ENE',
    });

    const response = await call('get', '/products', manager).expect(200);

    expect(
      (response.body as { upcDescription: string }[]).map(
        (item) => item.upcDescription,
      ),
    ).toEqual(['Agua', 'Zumo']);
  });

  it.each(['abc', '0', '-1', '99999999999'])(
    'answers 400 for the id %p',
    async (id) => {
      await call('get', `/products/${id}`, admin).expect(400);
    },
  );

  describe('database constraints', () => {
    const insert = (values: string): string =>
      `INSERT INTO products (upc_code, upc_description, category_code, subcategory_code,
         date_added, added_by, updated_date, modified_by, deleted_at, deleted_by)
       VALUES (${values})`;
    const valid = (
      upc = '010433218194',
      extra = "'LAC', 'LAC-LEC', now(), 'a', now(), 'a', NULL, NULL",
    ): string => insert(`'${upc}', 'Leche', ${extra}`);

    it('keeps the UPC unique only among active products', async () => {
      await dataSource.query(valid());
      await expect(violationOf(valid())).resolves.toEqual({
        code: '23505',
        constraint: 'uq_products_upc_code_active',
      });
      await dataSource.query(
        "UPDATE products SET deleted_at = now(), deleted_by = 'a'",
      );
      await expect(dataSource.query(valid())).resolves.toBeDefined();
    });

    it('rejects a subcategory of another category with the composite key', async () => {
      await expect(
        violationOf(
          valid(
            '010433218194',
            "'BEB', 'LAC-LEC', now(), 'a', now(), 'a', NULL, NULL",
          ),
        ),
      ).resolves.toEqual({
        code: '23503',
        constraint: 'fk_products_subcategory',
      });
    });

    it.each([
      [valid('10433218194'), 'ck_products_upc_code'],
      [
        insert(
          "'010433218194', '  ', 'LAC', 'LAC-LEC', now(), 'a', now(), 'a', NULL, NULL",
        ),
        'ck_products_description_not_blank',
      ],
      [
        valid(
          '010433218194',
          "'LAC', 'LAC-LEC', now(), 'a', now() - interval '1 day', 'a', NULL, NULL",
        ),
        'ck_products_dates',
      ],
      [
        valid(
          '010433218194',
          "'LAC', 'LAC-LEC', now(), 'a', now(), 'a', now(), NULL",
        ),
        'ck_products_deleted_pair',
      ],
    ])('rejects an invalid row with %#: %s', async (sql, constraint) => {
      await expect(violationOf(sql)).resolves.toEqual({
        code: '23514',
        constraint,
      });
    });
  });
});

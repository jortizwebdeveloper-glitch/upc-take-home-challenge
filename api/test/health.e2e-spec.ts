import { type INestApplication } from '@nestjs/common';
import request from 'supertest';
import { type App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { ERROR_CATALOG } from '../src/core/errors/error-catalog';
import { createTestApp } from './utils/create-test-app';

describe('GET /health (e2e)', () => {
  describe('with the database up', () => {
    let app: INestApplication<App>;

    beforeAll(async () => {
      app = await createTestApp();
    });

    afterAll(async () => {
      await app.close();
    });

    it('answers 200 with the database up', async () => {
      const response = await request(app.getHttpServer())
        .get('/health')
        .expect(200);

      expect(response.body).toMatchObject({
        status: 'ok',
        info: { database: { status: 'up' } },
      });
    });
  });

  describe('with the database down', () => {
    let app: INestApplication<App>;

    beforeAll(async () => {
      app = await createTestApp();
      await app.get(DataSource).destroy();
    });

    afterAll(async () => {
      await app.close();
    });

    it('answers 503 in the single error format without naming the component', async () => {
      const response = await request(app.getHttpServer())
        .get('/health')
        .expect(503);

      expect(response.body).toEqual({
        statusCode: 503,
        code: 'SERVICIO_NO_DISPONIBLE',
        message: ERROR_CATALOG.SERVICIO_NO_DISPONIBLE.message,
      });
    });
  });
});

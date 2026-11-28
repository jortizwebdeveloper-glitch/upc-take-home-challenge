import { type INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { type App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { ERROR_CATALOG } from '../src/core/errors/error-catalog';
import { UsersService } from '../src/modules/users/users.service';
import { createTestApp } from './utils/create-test-app';
import { resetDatabase } from './utils/reset-database';

const ADMIN = {
  username: 'admin@prueba.local',
  password: 'Admin123!',
  role: 'admin',
} as const;

const INVALID_CREDENTIALS = {
  statusCode: 401,
  code: 'CREDENCIALES_INVALIDAS',
  message: ERROR_CATALOG.CREDENCIALES_INVALIDAS.message,
};

describe('POST /auth/login (e2e)', () => {
  let app: INestApplication<App>;

  const login = (body: object): request.Test =>
    request(app.getHttpServer()).post('/auth/login').send(body);

  beforeAll(async () => {
    app = await createTestApp();
    await resetDatabase(app.get(DataSource));
    await app.get(UsersService).ensureUser(ADMIN);
  });

  afterAll(async () => {
    await app.close();
  });

  it('returns a 15 minute bearer token for valid credentials', async () => {
    const response = await login({
      username: ' Admin@Prueba.local ',
      password: ADMIN.password,
    }).expect(200);

    const body = response.body as { accessToken: string };
    expect(response.body).toMatchObject({
      tokenType: 'Bearer',
      expiresIn: 900,
    });
    expect(new JwtService().decode(body.accessToken)).toMatchObject({
      sub: '1',
      username: ADMIN.username,
      role: 'admin',
    });
    expect(response.body).not.toHaveProperty('refreshToken');
  });

  it('gives the same answer for a wrong password and an unknown user', async () => {
    const wrongPassword = await login({
      username: ADMIN.username,
      password: 'Otra123!',
    }).expect(401);
    const unknownUser = await login({
      username: 'nadie@prueba.local',
      password: ADMIN.password,
    }).expect(401);

    expect(wrongPassword.body).toEqual(INVALID_CREDENTIALS);
    expect(unknownUser.body).toEqual(INVALID_CREDENTIALS);
  });

  it('validates the body with field errors in Spanish', async () => {
    const response = await login({ username: '' }).expect(400);

    expect(response.body).toMatchObject({
      code: 'VALIDACION',
      errors: expect.arrayContaining([
        expect.objectContaining({
          field: 'username',
          message: 'El usuario es obligatorio.',
        }),
        expect.objectContaining({
          field: 'password',
          message: 'La contraseña es obligatoria.',
        }),
      ]) as unknown,
    });
  });

  it('does not offer login by GET', async () => {
    await request(app.getHttpServer())
      .get(`/auth/login?username=${ADMIN.username}&password=${ADMIN.password}`)
      .expect(404);
  });

  it('keeps /health public', async () => {
    await request(app.getHttpServer()).get('/health').expect(200);
  });

  it('documents the login route in the contract', async () => {
    const response = await request(app.getHttpServer())
      .get('/docs/json')
      .expect(200);

    const document = response.body as {
      paths: Record<string, Record<string, { responses: object }>>;
    };
    expect(
      Object.keys(document.paths['/auth/login']?.post?.responses ?? {}),
    ).toEqual(expect.arrayContaining(['200', '400', '401', '429']));
  });
});

describe('POST /auth/login rate limit (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it('answers 429 with Retry-After after 10 attempts in a minute', async () => {
    const attempt = (): request.Test =>
      request(app.getHttpServer())
        .post('/auth/login')
        .send({ username: 'nadie@prueba.local', password: 'Otra123!' });

    for (let index = 0; index < 10; index += 1) {
      await attempt().expect(401);
    }
    const blocked = await attempt().expect(429);

    expect(blocked.body).toMatchObject({ code: 'DEMASIADOS_INTENTOS' });
    expect(Number(blocked.headers['retry-after'])).toBeGreaterThan(0);
  });
});

import { type INestApplication } from '@nestjs/common';
import request from 'supertest';
import { type App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { sha256 } from '../src/shared/crypto/crypto';
import { UsersService } from '../src/modules/users/users.service';
import { createTestApp } from './utils/create-test-app';
import { resetDatabase } from './utils/reset-database';

const ADMIN = {
  username: 'admin@prueba.local',
  password: 'Admin123!',
  role: 'admin',
} as const;

interface SessionCookie {
  readonly value: string;
  readonly header: string;
}

function refreshCookieOf(response: request.Response): SessionCookie | null {
  const raw = response.headers['set-cookie'] as unknown;
  const cookies = Array.isArray(raw) ? (raw as string[]) : [];
  const header = cookies.find((cookie) => cookie.startsWith('refresh_token='));
  if (!header) {
    return null;
  }
  const value = header.slice('refresh_token='.length).split(';')[0] ?? '';
  return { value, header };
}

describe('Session lifecycle (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;

  const http = (): ReturnType<typeof request> => request(app.getHttpServer());

  async function login(): Promise<{ access: string; refresh: SessionCookie }> {
    const response = await http()
      .post('/auth/login')
      .send({ username: ADMIN.username, password: ADMIN.password })
      .expect(200);
    const refresh = refreshCookieOf(response);
    if (!refresh) {
      throw new Error('Login did not set the refresh cookie');
    }
    return {
      access: (response.body as { accessToken: string }).accessToken,
      refresh,
    };
  }

  const refresh = (token: string): request.Test =>
    http().post('/auth/refresh').set('Cookie', `refresh_token=${token}`);

  const openTokens = async (): Promise<number> => {
    const [row] = await dataSource.query<{ open: number }[]>(
      'SELECT count(*)::int AS open FROM refresh_tokens WHERE revoked_at IS NULL',
    );
    return row?.open ?? -1;
  };

  beforeAll(async () => {
    app = await createTestApp();
    dataSource = app.get(DataSource);
  });

  beforeEach(async () => {
    await resetDatabase(dataSource);
    await app.get(UsersService).ensureUser(ADMIN);
  });

  afterAll(async () => {
    await app.close();
  });

  it('sets an httpOnly, SameSite=Strict refresh cookie scoped to /auth and stores only its hash', async () => {
    const { refresh: cookie } = await login();

    expect(cookie.header).toMatch(/; Path=\/auth/);
    expect(cookie.header).toMatch(/; HttpOnly/);
    expect(cookie.header).toMatch(/; SameSite=Strict/);
    expect(cookie.header).not.toMatch(/; Secure/);
    expect(cookie.header).toMatch(/; Expires=/);

    const rows = await dataSource.query<{ token_hash: string }[]>(
      'SELECT token_hash FROM refresh_tokens',
    );
    expect(rows).toEqual([{ token_hash: sha256(cookie.value) }]);
  });

  it('rotates the refresh token and returns a new access token', async () => {
    const { refresh: first } = await login();

    const response = await refresh(first.value).expect(200);
    const second = refreshCookieOf(response);

    expect(response.body).toMatchObject({
      tokenType: 'Bearer',
      expiresIn: 900,
    });
    expect(second?.value).toBeDefined();
    expect(second?.value).not.toBe(first.value);
    const rows = await dataSource.query<
      { id: number; revoked: boolean; replaced_by: number | null }[]
    >(
      'SELECT id, revoked_at IS NOT NULL AS revoked, replaced_by FROM refresh_tokens ORDER BY id',
    );
    expect(rows).toEqual([
      { id: 1, revoked: true, replaced_by: 2 },
      { id: 2, revoked: false, replaced_by: null },
    ]);
  });

  it('detects reuse: the old token fails and every session of the user is closed', async () => {
    const { refresh: first } = await login();
    const rotated = refreshCookieOf(await refresh(first.value).expect(200));

    const reused = await refresh(first.value).expect(401);

    expect(reused.body).toMatchObject({ code: 'NO_AUTENTICADO' });
    expect(refreshCookieOf(reused)?.header).toMatch(/refresh_token=;/);
    await expect(openTokens()).resolves.toBe(0);
    await refresh(rotated?.value ?? '').expect(401);
  });

  it('rejects a refresh without cookie', async () => {
    const response = await http().post('/auth/refresh').expect(401);

    expect(response.body).toMatchObject({ code: 'NO_AUTENTICADO' });
  });

  it('logs out: revokes the refresh token, clears the cookie and answers 204', async () => {
    const { access, refresh: cookie } = await login();

    const response = await http()
      .post('/auth/logout')
      .set('Authorization', `Bearer ${access}`)
      .set('Cookie', `refresh_token=${cookie.value}`)
      .expect(204);

    expect(refreshCookieOf(response)?.header).toMatch(/refresh_token=;/);
    await expect(openTokens()).resolves.toBe(0);
    await refresh(cookie.value).expect(401);
  });

  it('requires a session to log out', async () => {
    const { refresh: cookie } = await login();

    await http()
      .post('/auth/logout')
      .set('Cookie', `refresh_token=${cookie.value}`)
      .expect(401);
    await expect(openTokens()).resolves.toBe(1);
  });

  it('documents refresh and logout with the cookie scheme', async () => {
    const response = await http().get('/docs/json').expect(200);
    const document = response.body as {
      paths: Record<string, Record<string, { security?: object[] }>>;
      components: { securitySchemes: Record<string, object> };
    };

    expect(document.components.securitySchemes).toHaveProperty('refresh_token');
    expect(document.paths['/auth/refresh']?.post?.security).toEqual([
      { refresh_token: [] },
    ]);
    expect(document.paths['/auth/logout']?.post).toBeDefined();
  });
});

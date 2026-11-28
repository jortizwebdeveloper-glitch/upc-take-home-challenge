import { Controller, Get, type INestApplication } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { type App } from 'supertest/types';
import { AllExceptionsFilter } from '../../../core/errors/all-exceptions.filter';
import { CurrentUser, Public, Roles } from '../decorators';
import { AccessTokens } from '../domain/access-tokens';
import { type SessionUser } from '../domain/session-user';
import { AuthGuard } from './auth.guard';
import { RolesGuard } from './roles.guard';

const USERS: Record<string, SessionUser> = {
  'admin.token.x': { id: 1, username: 'admin@prueba.local', role: 'admin' },
  'manager.token.x': {
    id: 2,
    username: 'manager@prueba.local',
    role: 'manager',
  },
};

class FakeAccessTokens extends AccessTokens {
  readonly lifetimeSeconds = 900;

  sign(): Promise<string> {
    return Promise.resolve('unused');
  }

  verify(token: string): Promise<SessionUser | null> {
    return Promise.resolve(USERS[token] ?? null);
  }
}

@Controller('test')
class TestController {
  @Get('public')
  @Public()
  open(): { ok: true } {
    return { ok: true };
  }

  @Get('session')
  session(@CurrentUser() user: SessionUser): SessionUser {
    return user;
  }

  @Get('admin')
  @Roles('admin')
  adminOnly(): { ok: true } {
    return { ok: true };
  }
}

@Controller('test-admin')
@Roles('admin')
class AdminController {
  @Get()
  list(): { ok: true } {
    return { ok: true };
  }
}

describe('AuthGuard and RolesGuard', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [TestController, AdminController],
      providers: [
        { provide: AccessTokens, useClass: FakeAccessTokens },
        { provide: APP_GUARD, useClass: AuthGuard },
        { provide: APP_GUARD, useClass: RolesGuard },
      ],
    }).compile();

    app = moduleRef.createNestApplication({ logger: false });
    app.useGlobalFilters(new AllExceptionsFilter());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  const get = (path: string, token?: string): request.Test => {
    const call = request(app.getHttpServer()).get(path);
    return token ? call.set('Authorization', `Bearer ${token}`) : call;
  };

  it('lets anyone reach a @Public route', async () => {
    await get('/test/public').expect(200);
  });

  it('closes every other route by default', async () => {
    const response = await get('/test/session').expect(401);

    expect(response.body).toMatchObject({ code: 'NO_AUTENTICADO' });
  });

  it('rejects an invalid token with 401', async () => {
    await get('/test/session', 'forged.token.x').expect(401);
  });

  it('ignores a token sent anywhere but the Authorization header', async () => {
    await request(app.getHttpServer())
      .get('/test/session?token=admin.token.x')
      .set('X-Access-Token', 'admin.token.x')
      .expect(401);
  });

  it('exposes the session user to the handler', async () => {
    const response = await get('/test/session', 'manager.token.x').expect(200);

    expect(response.body).toEqual(USERS['manager.token.x']);
  });

  it('answers 403 SIN_PERMISO when the role is not allowed', async () => {
    const response = await get('/test/admin', 'manager.token.x').expect(403);

    expect(response.body).toMatchObject({ code: 'SIN_PERMISO' });
  });

  it('lets the admin through a route that requires admin', async () => {
    await get('/test/admin', 'admin.token.x').expect(200);
  });

  it('applies @Roles declared on the controller class', async () => {
    await get('/test-admin', 'manager.token.x').expect(403);
    await get('/test-admin', 'admin.token.x').expect(200);
  });
});

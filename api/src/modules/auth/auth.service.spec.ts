import { AppException } from '../../core/errors/app.exception';
import { PasswordHasher } from '../users/domain/password-hasher';
import { type User } from '../users/user.entity';
import { type UsersService } from '../users/users.service';
import { AuthService } from './auth.service';
import { type SessionUser } from './domain/session-user';
import { type IssuedSession, type SessionsService } from './sessions.service';

class RecordingHasher extends PasswordHasher {
  readonly verified: string[] = [];

  hash(password: string): Promise<string> {
    return Promise.resolve(`hashed:${password}`);
  }

  verify(password: string, passwordHash: string): Promise<boolean> {
    this.verified.push(passwordHash);
    return Promise.resolve(passwordHash === `hashed:${password}`);
  }
}

const ADMIN: User = {
  id: 7,
  username: 'admin@prueba.local',
  passwordHash: 'hashed:Admin123!',
  role: 'admin',
};

function usersWith(user: User | null): UsersService {
  return {
    findByUsername: () => Promise.resolve(user),
  } as unknown as UsersService;
}

function recordingSessions(started: SessionUser[]): SessionsService {
  return {
    start: (user: SessionUser): Promise<IssuedSession> => {
      started.push(user);
      return Promise.resolve({
        accessToken: `token-for:${user.id}`,
        tokenType: 'Bearer',
        expiresIn: 900,
        refreshToken: 'refresh',
        refreshExpiresAt: new Date(0),
      });
    },
  } as unknown as SessionsService;
}

async function errorOf(action: Promise<unknown>): Promise<AppException> {
  try {
    await action;
  } catch (error) {
    if (error instanceof AppException) {
      return error;
    }
    throw error;
  }
  throw new Error('Expected an AppException');
}

describe('AuthService', () => {
  let hasher: RecordingHasher;
  let started: SessionUser[];

  async function serviceWith(user: User | null): Promise<AuthService> {
    hasher = new RecordingHasher();
    started = [];
    const service = new AuthService(
      usersWith(user),
      hasher,
      recordingSessions(started),
    );
    await service.onModuleInit();
    return service;
  }

  it('starts a session with the user data for valid credentials', async () => {
    const service = await serviceWith(ADMIN);

    await expect(
      service.login(ADMIN.username, 'Admin123!'),
    ).resolves.toMatchObject({ accessToken: 'token-for:7' });
    expect(started).toEqual([
      { id: 7, username: ADMIN.username, role: 'admin' },
    ]);
  });

  it('answers CREDENCIALES_INVALIDAS for a wrong password and starts no session', async () => {
    const service = await serviceWith(ADMIN);

    const error = await errorOf(service.login(ADMIN.username, 'Otra123!'));

    expect(error.body).toEqual({
      statusCode: 401,
      code: 'CREDENCIALES_INVALIDAS',
      message: 'Usuario o contraseña incorrectos.',
    });
    expect(started).toEqual([]);
  });

  it('gives the same answer for an unknown user', async () => {
    const service = await serviceWith(null);

    const error = await errorOf(service.login('nadie@prueba.local', 'x'));

    expect(error.body.code).toBe('CREDENCIALES_INVALIDAS');
  });

  it('still compares against the dummy hash when the user does not exist', async () => {
    const service = await serviceWith(null);

    await errorOf(service.login('nadie@prueba.local', 'Admin123!'));

    expect(hasher.verified).toHaveLength(1);
    expect(hasher.verified[0]).toMatch(/^hashed:[A-Za-z0-9_-]{43}$/);
  });
});

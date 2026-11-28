import { AppException } from '../../core/errors/app.exception';
import { PasswordHasher } from '../users/domain/password-hasher';
import { type User } from '../users/user.entity';
import { type UsersService } from '../users/users.service';
import { AuthService } from './auth.service';
import { AccessTokens } from './domain/access-tokens';
import { type SessionUser } from './domain/session-user';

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

class FakeAccessTokens extends AccessTokens {
  readonly lifetimeSeconds = 900;

  sign(user: SessionUser): Promise<string> {
    return Promise.resolve(`token-for:${user.id}:${user.role}`);
  }

  verify(): Promise<SessionUser | null> {
    return Promise.resolve(null);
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

  async function serviceWith(user: User | null): Promise<AuthService> {
    hasher = new RecordingHasher();
    const service = new AuthService(
      usersWith(user),
      hasher,
      new FakeAccessTokens(),
    );
    await service.onModuleInit();
    return service;
  }

  it('returns a bearer token for valid credentials', async () => {
    const service = await serviceWith(ADMIN);

    await expect(service.login(ADMIN.username, 'Admin123!')).resolves.toEqual({
      accessToken: 'token-for:7:admin',
      tokenType: 'Bearer',
      expiresIn: 900,
    });
  });

  it('answers CREDENCIALES_INVALIDAS for a wrong password', async () => {
    const service = await serviceWith(ADMIN);

    const error = await errorOf(service.login(ADMIN.username, 'Otra123!'));

    expect(error.body).toEqual({
      statusCode: 401,
      code: 'CREDENCIALES_INVALIDAS',
      message: 'Usuario o contraseña incorrectos.',
    });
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

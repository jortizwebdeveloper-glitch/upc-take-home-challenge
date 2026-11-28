import { type TypedConfigService } from '../../core/config/app-config';
import { AppException } from '../../core/errors/app.exception';
import { sha256 } from '../../shared/crypto/crypto';
import { type User } from '../users/user.entity';
import { type UsersService } from '../users/users.service';
import { AccessTokens } from './domain/access-tokens';
import {
  type NewRefreshToken,
  RefreshTokensRepository,
  type StoredRefreshToken,
} from './domain/refresh-tokens.repository';
import { type SessionUser } from './domain/session-user';
import { SessionsService } from './sessions.service';

interface Row extends StoredRefreshToken {
  tokenHash: string;
  revokedAt: Date | null;
  replacedBy: number | null;
}

class InMemoryRefreshTokens extends RefreshTokensRepository {
  readonly rows: Row[] = [];

  create(token: NewRefreshToken): Promise<void> {
    this.insert(token);
    return Promise.resolve();
  }

  findByHash(tokenHash: string): Promise<StoredRefreshToken | null> {
    return Promise.resolve(
      this.rows.find((row) => row.tokenHash === tokenHash) ?? null,
    );
  }

  rotate(currentId: number, next: NewRefreshToken): Promise<boolean> {
    const current = this.rows.find((row) => row.id === currentId);
    if (!current || current.revokedAt) {
      return Promise.resolve(false);
    }
    current.revokedAt = new Date();
    current.replacedBy = this.insert(next).id;
    return Promise.resolve(true);
  }

  revokeByHash(tokenHash: string): Promise<void> {
    for (const row of this.rows) {
      if (row.tokenHash === tokenHash) {
        row.revokedAt ??= new Date();
      }
    }
    return Promise.resolve();
  }

  revokeAllForUser(userId: number): Promise<void> {
    for (const row of this.rows) {
      if (row.userId === userId) {
        row.revokedAt ??= new Date();
      }
    }
    return Promise.resolve();
  }

  private insert(token: NewRefreshToken): Row {
    const row: Row = {
      id: this.rows.length + 1,
      ...token,
      revokedAt: null,
      replacedBy: null,
    };
    this.rows.push(row);
    return row;
  }
}

class FakeAccessTokens extends AccessTokens {
  readonly lifetimeSeconds = 900;

  sign(user: SessionUser): Promise<string> {
    return Promise.resolve(`access:${user.id}:${user.role}`);
  }

  verify(): Promise<SessionUser | null> {
    return Promise.resolve(null);
  }
}

const ADMIN: User = {
  id: 1,
  username: 'admin@prueba.local',
  passwordHash: 'x',
  role: 'admin',
};

function usersWith(users: User[]): UsersService {
  return {
    findById: (id: number) =>
      Promise.resolve(users.find((user) => user.id === id) ?? null),
  } as unknown as UsersService;
}

const config = {
  get: () => 7,
} as unknown as TypedConfigService;

async function codeOf(action: Promise<unknown>): Promise<string> {
  try {
    await action;
  } catch (error) {
    if (error instanceof AppException) {
      return error.body.code;
    }
    throw error;
  }
  throw new Error('Expected an AppException');
}

describe('SessionsService', () => {
  let repository: InMemoryRefreshTokens;
  let service: SessionsService;

  function build(users: User[] = [ADMIN]): void {
    repository = new InMemoryRefreshTokens();
    service = new SessionsService(
      usersWith(users),
      new FakeAccessTokens(),
      repository,
      config,
    );
  }

  beforeEach(() => build());

  it('starts a session storing only the hash of a 7 day refresh token', async () => {
    const before = Date.now();
    const session = await service.start(ADMIN);

    expect(session).toMatchObject({
      accessToken: 'access:1:admin',
      tokenType: 'Bearer',
      expiresIn: 900,
    });
    expect(session.refreshToken).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(repository.rows).toEqual([
      expect.objectContaining({
        userId: 1,
        tokenHash: sha256(session.refreshToken),
        revokedAt: null,
      }),
    ]);
    const lifetime = session.refreshExpiresAt.getTime() - before;
    expect(lifetime).toBeGreaterThanOrEqual(7 * 24 * 3600 * 1000);
    expect(lifetime).toBeLessThan(7 * 24 * 3600 * 1000 + 5000);
  });

  it('rotates the refresh token: the old one is revoked and linked to the new one', async () => {
    const first = await service.start(ADMIN);

    const second = await service.refresh(first.refreshToken);

    expect(second.refreshToken).not.toBe(first.refreshToken);
    expect(repository.rows[0]).toMatchObject({ replacedBy: 2 });
    expect(repository.rows[0]?.revokedAt).not.toBeNull();
    expect(repository.rows[1]?.revokedAt).toBeNull();
  });

  it('treats a reused refresh token as theft and revokes every session of the user', async () => {
    const first = await service.start(ADMIN);
    await service.refresh(first.refreshToken);
    const other = await service.start(ADMIN);

    await expect(codeOf(service.refresh(first.refreshToken))).resolves.toBe(
      'NO_AUTENTICADO',
    );
    expect(repository.rows.every((row) => row.revokedAt !== null)).toBe(true);
    await expect(codeOf(service.refresh(other.refreshToken))).resolves.toBe(
      'NO_AUTENTICADO',
    );
  });

  it('rejects an expired refresh token', async () => {
    const session = await service.start(ADMIN);
    const row = repository.rows[0];
    if (row) {
      Object.assign(row, { expiresAt: new Date(Date.now() - 1) });
    }

    await expect(codeOf(service.refresh(session.refreshToken))).resolves.toBe(
      'NO_AUTENTICADO',
    );
  });

  it.each([undefined, '', 'malformed', 'A'.repeat(43)])(
    'rejects the refresh token %p',
    async (raw) => {
      await expect(codeOf(service.refresh(raw))).resolves.toBe(
        'NO_AUTENTICADO',
      );
    },
  );

  it('rejects the refresh of a user that no longer exists', async () => {
    const session = await service.start(ADMIN);
    build([]);
    repository.rows.push({
      id: 1,
      userId: 1,
      tokenHash: sha256(session.refreshToken),
      expiresAt: new Date(Date.now() + 60_000),
      revokedAt: null,
      replacedBy: null,
    });

    await expect(codeOf(service.refresh(session.refreshToken))).resolves.toBe(
      'NO_AUTENTICADO',
    );
  });

  it('ends a session by revoking its refresh token', async () => {
    const session = await service.start(ADMIN);

    await service.end(session.refreshToken);

    expect(repository.rows[0]?.revokedAt).not.toBeNull();
    await expect(codeOf(service.refresh(session.refreshToken))).resolves.toBe(
      'NO_AUTENTICADO',
    );
  });

  it('ends a session without a cookie as a no-op', async () => {
    await expect(service.end(undefined)).resolves.toBeUndefined();
  });
});

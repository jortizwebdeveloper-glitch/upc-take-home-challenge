import { AppException } from '../../core/errors/app.exception';
import { PasswordHasher } from './domain/password-hasher';
import { type UserToInsert, UsersRepository } from './domain/users.repository';
import { type User } from './user.entity';
import { UsersService } from './users.service';

class InMemoryUsersRepository extends UsersRepository {
  readonly rows: User[] = [];

  findById(id: number): Promise<User | null> {
    return Promise.resolve(this.rows.find((row) => row.id === id) ?? null);
  }

  findByUsername(username: string): Promise<User | null> {
    return Promise.resolve(
      this.rows.find((row) => row.username === username) ?? null,
    );
  }

  insertIfMissing(user: UserToInsert): Promise<boolean> {
    if (this.rows.some((row) => row.username === user.username)) {
      return Promise.resolve(false);
    }
    this.rows.push({ id: this.rows.length + 1, ...user });
    return Promise.resolve(true);
  }

  updatePasswordHash(id: number, passwordHash: string): Promise<void> {
    const row = this.rows.find((candidate) => candidate.id === id);
    if (row) {
      row.passwordHash = passwordHash;
    }
    return Promise.resolve();
  }
}

class FakePasswordHasher extends PasswordHasher {
  hash(password: string): Promise<string> {
    return Promise.resolve(`hashed:${password}`);
  }

  verify(password: string, passwordHash: string): Promise<boolean> {
    return Promise.resolve(passwordHash === `hashed:${password}`);
  }
}

const ADMIN = {
  username: 'admin@prueba.local',
  password: 'Admin123!',
  role: 'admin',
} as const;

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

describe('UsersService', () => {
  let repository: InMemoryUsersRepository;
  let service: UsersService;

  beforeEach(() => {
    repository = new InMemoryUsersRepository();
    service = new UsersService(repository, new FakePasswordHasher());
  });

  describe('ensureUser', () => {
    it('stores the normalized username and the hash, never the password', async () => {
      await expect(
        service.ensureUser({ ...ADMIN, username: ' Admin@Prueba.LOCAL ' }),
      ).resolves.toBe('created');

      expect(repository.rows).toEqual([
        {
          id: 1,
          username: 'admin@prueba.local',
          passwordHash: 'hashed:Admin123!',
          role: 'admin',
        },
      ]);
    });

    it('answers existing and keeps the current password', async () => {
      await service.ensureUser(ADMIN);

      await expect(
        service.ensureUser({ ...ADMIN, password: 'OtraClave123!' }),
      ).resolves.toBe('existing');
      expect(repository.rows[0]?.passwordHash).toBe('hashed:Admin123!');
    });

    it('rejects an invalid password without writing', async () => {
      const error = await errorOf(
        service.ensureUser({ ...ADMIN, password: 'corta' }),
      );

      expect(error.body).toMatchObject({
        code: 'VALIDACION',
        errors: [{ field: 'password', code: 'CONTRASENA_MUY_CORTA' }],
      });
      expect(repository.rows).toEqual([]);
    });
  });

  describe('findByUsername', () => {
    it('normalizes before searching', async () => {
      await service.ensureUser(ADMIN);

      await expect(
        service.findByUsername('  ADMIN@prueba.local'),
      ).resolves.toMatchObject({ id: 1 });
    });
  });

  describe('resetPassword', () => {
    it('replaces the hash of the normalized user', async () => {
      await service.ensureUser(ADMIN);

      await service.resetPassword('Admin@Prueba.local', 'NuevaClave456!');

      expect(repository.rows[0]?.passwordHash).toBe('hashed:NuevaClave456!');
    });

    it('answers NO_ENCONTRADO for an unknown user', async () => {
      const error = await errorOf(
        service.resetPassword('nadie@prueba.local', 'NuevaClave456!'),
      );

      expect(error.body.code).toBe('NO_ENCONTRADO');
    });

    it('validates the password before looking for the user', async () => {
      const error = await errorOf(
        service.resetPassword('nadie@prueba.local', 'a'.repeat(73)),
      );

      expect(error.body).toMatchObject({
        code: 'VALIDACION',
        errors: [{ field: 'password', code: 'CONTRASENA_MUY_LARGA' }],
      });
    });
  });
});

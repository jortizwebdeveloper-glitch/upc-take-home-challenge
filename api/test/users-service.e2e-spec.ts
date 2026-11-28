import { type INestApplication } from '@nestjs/common';
import { DataSource, type Repository } from 'typeorm';
import { AppException } from '../src/core/errors/app.exception';
import { PasswordHasher } from '../src/modules/users/domain/password-hasher';
import { User } from '../src/modules/users/user.entity';
import { UsersService } from '../src/modules/users/users.service';
import { createTestApp } from './utils/create-test-app';
import { resetDatabase } from './utils/reset-database';

const ADMIN = {
  username: 'admin@prueba.local',
  password: 'Admin123!',
  role: 'admin',
} as const;

describe('UsersService (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let users: Repository<User>;
  let service: UsersService;
  let hasher: PasswordHasher;

  beforeAll(async () => {
    app = await createTestApp();
    dataSource = app.get(DataSource);
    users = dataSource.getRepository(User);
    service = app.get(UsersService);
    hasher = app.get(PasswordHasher);
  });

  beforeEach(async () => {
    await resetDatabase(dataSource);
  });

  afterAll(async () => {
    await app.close();
  });

  async function storedHashOf(username: string): Promise<string> {
    return (await users.findOneByOrFail({ username })).passwordHash;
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

  describe('ensureUser', () => {
    it('creates the user with a bcrypt hash and never the plain password', async () => {
      await expect(service.ensureUser(ADMIN)).resolves.toBe('created');

      const hash = await storedHashOf(ADMIN.username);
      expect(hash).toMatch(/^\$2b\$12\$.{53}$/);
      expect(hash).not.toContain(ADMIN.password);
      await expect(hasher.verify(ADMIN.password, hash)).resolves.toBe(true);
    });

    it('normalizes the username before storing it', async () => {
      await service.ensureUser({ ...ADMIN, username: '  Admin@Prueba.LOCAL ' });

      await expect(
        users.findOneBy({ username: ADMIN.username }),
      ).resolves.toMatchObject({
        role: 'admin',
      });
    });

    it('keeps an existing user and its password untouched', async () => {
      await service.ensureUser(ADMIN);
      const before = await storedHashOf(ADMIN.username);

      await expect(
        service.ensureUser({ ...ADMIN, password: 'OtraClave123!' }),
      ).resolves.toBe('existing');

      await expect(storedHashOf(ADMIN.username)).resolves.toBe(before);
      await expect(users.count()).resolves.toBe(1);
    });

    it('rejects an invalid password before touching the database', async () => {
      const error = await errorOf(
        service.ensureUser({ ...ADMIN, password: 'corta' }),
      );

      expect(error.body).toMatchObject({
        code: 'VALIDACION',
        errors: [{ field: 'password', code: 'CONTRASENA_MUY_CORTA' }],
      });
      await expect(users.count()).resolves.toBe(0);
    });
  });

  describe('findByUsername', () => {
    it('finds the user regardless of case and surrounding spaces', async () => {
      await service.ensureUser(ADMIN);

      await expect(
        service.findByUsername(' ADMIN@prueba.local '),
      ).resolves.toMatchObject({ username: ADMIN.username });
    });

    it('returns null for an unknown user', async () => {
      await expect(
        service.findByUsername('nadie@prueba.local'),
      ).resolves.toBeNull();
    });
  });

  describe('resetPassword', () => {
    it('replaces the hash: the new password works and the old one does not', async () => {
      await service.ensureUser(ADMIN);

      await service.resetPassword('Admin@Prueba.local', 'NuevaClave456!');

      const hash = await storedHashOf(ADMIN.username);
      await expect(hasher.verify('NuevaClave456!', hash)).resolves.toBe(true);
      await expect(hasher.verify(ADMIN.password, hash)).resolves.toBe(false);
    });

    it('answers NO_ENCONTRADO for an unknown user', async () => {
      const error = await errorOf(
        service.resetPassword('nadie@prueba.local', 'NuevaClave456!'),
      );

      expect(error.body.code).toBe('NO_ENCONTRADO');
    });

    it('rejects a password longer than 72 bytes and keeps the old hash', async () => {
      await service.ensureUser(ADMIN);
      const before = await storedHashOf(ADMIN.username);

      const error = await errorOf(
        service.resetPassword(ADMIN.username, 'a'.repeat(73)),
      );

      expect(error.body).toMatchObject({
        code: 'VALIDACION',
        errors: [{ field: 'password', code: 'CONTRASENA_MUY_LARGA' }],
      });
      await expect(storedHashOf(ADMIN.username)).resolves.toBe(before);
    });
  });
});

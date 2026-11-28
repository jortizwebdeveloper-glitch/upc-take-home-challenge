import { type INestApplication } from '@nestjs/common';
import { DataSource, QueryFailedError, type Repository } from 'typeorm';
import { User } from '../src/modules/users/user.entity';
import { createTestApp } from './utils/create-test-app';
import { resetDatabase } from './utils/reset-database';

const BCRYPT_LIKE_HASH = `$2b$12$${'a'.repeat(53)}`;

describe('users table (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let users: Repository<User>;

  beforeAll(async () => {
    app = await createTestApp();
    dataSource = app.get(DataSource);
    users = dataSource.getRepository(User);
  });

  beforeEach(async () => {
    await resetDatabase(dataSource);
  });

  afterAll(async () => {
    await app.close();
  });

  function insert(values: Partial<User>): Promise<unknown> {
    return users.insert({
      username: 'admin@prueba.local',
      passwordHash: BCRYPT_LIKE_HASH,
      role: 'admin',
      ...values,
    });
  }

  async function violationOf(
    values: Partial<User>,
  ): Promise<{ code: unknown; constraint: unknown }> {
    try {
      await insert(values);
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
    throw new Error('Expected the insert to fail');
  }

  it('stores a valid user with a generated id', async () => {
    await insert({});

    await expect(users.findOneByOrFail({ id: 1 })).resolves.toMatchObject({
      username: 'admin@prueba.local',
      role: 'admin',
    });
  });

  it('rejects a repeated username with uq_users_username', async () => {
    await insert({});

    await expect(violationOf({ role: 'manager' })).resolves.toEqual({
      code: '23505',
      constraint: 'uq_users_username',
    });
  });

  it.each([
    'Admin@Prueba.local',
    ' admin@prueba.local',
    'admin@prueba.local ',
    '',
  ])(
    'rejects the username "%s" with ck_users_username_normalized',
    async (username) => {
      await expect(violationOf({ username })).resolves.toEqual({
        code: '23514',
        constraint: 'ck_users_username_normalized',
      });
    },
  );

  it('rejects an unknown role with ck_users_role', async () => {
    await expect(
      violationOf({ role: 'root' as User['role'] }),
    ).resolves.toEqual({ code: '23514', constraint: 'ck_users_role' });
  });

  it('empties the tables and restarts the ids between tests', async () => {
    await insert({});
    await resetDatabase(dataSource);
    await insert({ username: 'manager@prueba.local', role: 'manager' });

    await expect(users.find()).resolves.toEqual([
      expect.objectContaining({ id: 1, username: 'manager@prueba.local' }),
    ]);
  });
});

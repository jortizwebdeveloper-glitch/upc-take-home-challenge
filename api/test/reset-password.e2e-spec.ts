import { type INestApplication } from '@nestjs/common';
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { DataSource } from 'typeorm';
import { SessionsService } from '../src/modules/auth/sessions.service';
import { PasswordHasher } from '../src/modules/users/domain/password-hasher';
import { UsersService } from '../src/modules/users/users.service';
import { createTestApp } from './utils/create-test-app';
import { resetDatabase } from './utils/reset-database';

const API_ROOT = join(__dirname, '..');
const TS_NODE = join(API_ROOT, 'node_modules', '.bin', 'ts-node');
const COMMAND = join(API_ROOT, 'src', 'commands', 'reset-password.ts');

const ADMIN = {
  username: 'admin@prueba.local',
  password: 'Admin123!',
  role: 'admin',
} as const;
const NEW_PASSWORD = 'NuevaClave456!';

interface CommandResult {
  readonly code: number | null;
  readonly output: string;
}

function runResetPassword(
  args: readonly string[],
  input: string,
): Promise<CommandResult> {
  return new Promise((resolve, reject) => {
    const child = spawn(TS_NODE, ['--transpile-only', COMMAND, ...args], {
      cwd: API_ROOT,
      env: process.env,
    });
    let output = '';
    child.stdout.on('data', (chunk: Buffer) => (output += chunk.toString()));
    child.stderr.on('data', (chunk: Buffer) => (output += chunk.toString()));
    child.on('error', reject);
    child.on('close', (code) => resolve({ code, output }));
    child.stdin.end(input);
  });
}

describe('npm run reset-password (e2e)', () => {
  let app: INestApplication;
  let users: UsersService;
  let hasher: PasswordHasher;

  beforeAll(async () => {
    app = await createTestApp();
    users = app.get(UsersService);
    hasher = app.get(PasswordHasher);
  });

  beforeEach(async () => {
    await resetDatabase(app.get(DataSource));
    await users.ensureUser(ADMIN);
  });

  afterAll(async () => {
    await app.close();
  });

  async function currentHash(): Promise<string> {
    const user = await users.findByUsername(ADMIN.username);
    if (!user) {
      throw new Error('The admin user should exist');
    }
    return user.passwordHash;
  }

  it('resets the password, closes the open sessions and never prints it', async () => {
    const user = await users.findByUsername(ADMIN.username);
    await app.get(SessionsService).start({
      id: user?.id ?? 0,
      username: ADMIN.username,
      role: 'admin',
    });

    const result = await runResetPassword(
      ['Admin@Prueba.local'],
      `${NEW_PASSWORD}\n${NEW_PASSWORD}\n`,
    );

    expect(result).toMatchObject({ code: 0 });
    expect(result.output).toContain(
      'Contraseña restablecida para admin@prueba.local. Se cerraron sus sesiones abiertas.',
    );
    await expect(
      app
        .get(DataSource)
        .query(
          'SELECT count(*)::int AS open FROM refresh_tokens WHERE revoked_at IS NULL',
        ),
    ).resolves.toEqual([{ open: 0 }]);
    expect(result.output).not.toContain(NEW_PASSWORD);
    await expect(
      hasher.verify(NEW_PASSWORD, await currentHash()),
    ).resolves.toBe(true);
  });

  it('exits with 1 when the confirmation does not match', async () => {
    const before = await currentHash();

    const result = await runResetPassword(
      [ADMIN.username],
      `${NEW_PASSWORD}\nOtraDistinta789!\n`,
    );

    expect(result.code).toBe(1);
    expect(result.output).toContain('Las contraseñas no coinciden');
    expect(result.output).not.toContain(NEW_PASSWORD);
    await expect(currentHash()).resolves.toBe(before);
  });

  it('exits with 1 and explains the rule when the password is too short', async () => {
    const before = await currentHash();

    const result = await runResetPassword([ADMIN.username], 'corta\ncorta\n');

    expect(result.code).toBe(1);
    expect(result.output).toContain(
      'La contraseña debe tener al menos 8 caracteres.',
    );
    await expect(currentHash()).resolves.toBe(before);
  });

  it('exits with 1 when the user does not exist', async () => {
    const result = await runResetPassword(
      ['nadie@prueba.local'],
      `${NEW_PASSWORD}\n${NEW_PASSWORD}\n`,
    );

    expect(result.code).toBe(1);
    expect(result.output).toContain('No existe el usuario nadie@prueba.local.');
  });

  it('exits with 1 when the input ends before the confirmation', async () => {
    const before = await currentHash();

    const result = await runResetPassword(
      [ADMIN.username],
      `${NEW_PASSWORD}\n`,
    );

    expect(result.code).toBe(1);
    expect(result.output).toContain('Operación cancelada');
    await expect(currentHash()).resolves.toBe(before);
  });

  it.each([[[]], [['uno@prueba.local', 'dos@prueba.local']]])(
    'exits with 2 and shows the usage for the arguments %p',
    async (args) => {
      const result = await runResetPassword(args, '');

      expect(result.code).toBe(2);
      expect(result.output).toContain(
        'Uso: npm run reset-password -- <usuario>',
      );
    },
  );
});

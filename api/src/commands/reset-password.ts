import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppException } from '../core/errors/app.exception';
import { SessionsService } from '../modules/auth/sessions.service';
import { UsersService } from '../modules/users/users.service';
import { CliModule } from './cli.module';
import { createSecretReader, InputCancelledError } from './hidden-input';

const EXIT_OK = 0;
const EXIT_FAILURE = 1;
const EXIT_USAGE = 2;

const USAGE = 'Uso: npm run reset-password -- <usuario>';

function fail(message: string): number {
  process.stderr.write(`${message}\n`);
  return EXIT_FAILURE;
}

async function askNewPassword(): Promise<string | null> {
  const reader = createSecretReader();
  try {
    const password = await reader.read('Contraseña nueva: ');
    const confirmation = await reader.read('Repítela: ');
    return password === confirmation ? password : null;
  } finally {
    reader.close();
  }
}

async function resetPassword(args: readonly string[]): Promise<number> {
  const [username, ...extra] = args;
  if (!username || extra.length > 0) {
    process.stderr.write(`${USAGE}\n`);
    return EXIT_USAGE;
  }

  const app = await NestFactory.createApplicationContext(CliModule, {
    logger: ['error', 'warn'],
    abortOnError: false,
  });

  try {
    const users = app.get(UsersService);
    const user = await users.findByUsername(username);
    if (!user) {
      return fail(`No existe el usuario ${username.trim()}.`);
    }

    const password = await askNewPassword();
    if (password === null) {
      return fail('Las contraseñas no coinciden. No se cambió nada.');
    }

    await users.resetPassword(user.username, password);
    await app.get(SessionsService).revokeAllForUser(user.id);
    process.stdout.write(
      `Contraseña restablecida para ${user.username}. Se cerraron sus sesiones abiertas.\n`,
    );
    return EXIT_OK;
  } catch (error) {
    if (error instanceof InputCancelledError) {
      return fail(`${error.message} No se cambió nada.`);
    }
    if (error instanceof AppException && error.body.errors) {
      return fail(error.body.errors.map((item) => item.message).join('\n'));
    }
    throw error;
  } finally {
    await app.close();
  }
}

resetPassword(process.argv.slice(2)).then(
  (code) => {
    process.exitCode = code;
  },
  (error: unknown) => {
    new Logger('reset-password').error(
      'No se pudo restablecer la contraseña.',
      error instanceof Error ? error.stack : String(error),
    );
    process.exitCode = EXIT_FAILURE;
  },
);

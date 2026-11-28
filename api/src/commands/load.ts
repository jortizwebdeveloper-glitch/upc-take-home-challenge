import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, relative, resolve } from 'node:path';
import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { type TypedConfigService } from '../core/config/app-config';
import { AppException } from '../core/errors/app.exception';
import { ImportFileError } from '../modules/import/domain/csv-source';
import { type ImportSummary } from '../modules/import/domain/report.rules';
import { ImportService } from '../modules/import/import.service';
import { type NewUser } from '../modules/users/users.service';
import { CliModule } from './cli.module';

const EXIT_OK = 0;
const EXIT_FAILURE = 1;
const EXIT_USAGE = 2;

const USAGE = 'Uso: npm run load [-- <archivo.csv>]';
const DEFAULT_FILE = join('..', 'data', 'productos.csv');
const REPORTS_DIR = 'reports';

function fail(message: string): number {
  process.stderr.write(`${message}\n`);
  return EXIT_FAILURE;
}

async function readSource(path: string): Promise<string | null> {
  try {
    return await readFile(path, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return null;
    }
    throw error;
  }
}

function initialUsers(config: TypedConfigService): NewUser[] {
  return [
    {
      username: config.get('INITIAL_ADMIN_USERNAME', { infer: true }),
      password: config.get('INITIAL_ADMIN_PASSWORD', { infer: true }),
      role: 'admin',
    },
    {
      username: config.get('INITIAL_MANAGER_USERNAME', { infer: true }),
      password: config.get('INITIAL_MANAGER_PASSWORD', { infer: true }),
      role: 'manager',
    },
  ];
}

function summaryText(
  runId: number,
  summary: ImportSummary,
  reportPath: string,
): string {
  return [
    `Carga terminada (corrida ${runId}).`,
    `  Filas leídas:     ${summary.filasLeidas}`,
    `  Cargadas:         ${summary.cargadas} (nuevas ${summary.nuevas}, ya existían ${summary.yaExistian})`,
    `  Omitidas:         ${summary.omitidas}`,
    `  Rechazadas:       ${summary.rechazadas}`,
    `  Con advertencias: ${summary.conAdvertencias}`,
    `  Categorías:       ${summary.categorias}`,
    `  Subcategorías:    ${summary.subcategorias}`,
    `  Usuarios:         ${summary.usuarios}`,
    `Reporte completo: ${reportPath}`,
    '',
  ].join('\n');
}

async function load(args: readonly string[]): Promise<number> {
  if (args.length > 1) {
    process.stderr.write(`${USAGE}\n`);
    return EXIT_USAGE;
  }

  const file = resolve(args[0] ?? DEFAULT_FILE);
  const content = await readSource(file);
  if (content === null) {
    return fail(`No existe el archivo ${file}. No se cargó nada.`);
  }

  const app = await NestFactory.createApplicationContext(CliModule, {
    logger: ['error', 'warn'],
    abortOnError: false,
  });

  try {
    const config = app.get<TypedConfigService>(ConfigService);
    const { runId, report } = await app.get(ImportService).load({
      content,
      initialUsers: initialUsers(config),
    });

    await mkdir(REPORTS_DIR, { recursive: true });
    const reportPath = join(REPORTS_DIR, `carga-${runId}.json`);
    await writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`);

    process.stdout.write(
      summaryText(runId, report.resumen, relative(process.cwd(), reportPath)),
    );
    return EXIT_OK;
  } catch (error) {
    if (error instanceof ImportFileError) {
      return fail(error.message);
    }
    if (error instanceof AppException && error.body.errors) {
      return fail(
        [
          'Los usuarios iniciales del .env no son válidos. No se cargó nada.',
          ...error.body.errors.map((item) => `  - ${item.message}`),
        ].join('\n'),
      );
    }
    throw error;
  } finally {
    await app.close();
  }
}

load(process.argv.slice(2)).then(
  (code) => {
    process.exitCode = code;
  },
  (error: unknown) => {
    new Logger('load').error(
      'La carga falló y no se guardó nada.',
      error instanceof Error ? error.stack : String(error),
    );
    process.exitCode = EXIT_FAILURE;
  },
);

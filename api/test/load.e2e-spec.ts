import { type INestApplication } from '@nestjs/common';
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseEnv } from 'node:util';
import request from 'supertest';
import { type App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { ImportRunsRepository } from '../src/modules/import/domain/import-runs.repository';
import { type ImportSummary } from '../src/modules/import/domain/report.rules';
import { ImportModule } from '../src/modules/import/import.module';
import { ImportService } from '../src/modules/import/import.service';
import { ProductsService } from '../src/modules/products/products.service';
import { type NewUser, UsersService } from '../src/modules/users/users.service';
import { sha256 } from '../src/shared/crypto/crypto';
import { createTestApp } from './utils/create-test-app';
import { resetDatabase } from './utils/reset-database';

const API_ROOT = join(__dirname, '..');
const CSV_PATH = join(API_ROOT, '..', 'data', 'productos.csv');
const CSV = readFileSync(CSV_PATH, 'utf8');
const TS_NODE = join(API_ROOT, 'node_modules', '.bin', 'ts-node');
const COMMAND = join(API_ROOT, 'src', 'commands', 'load.ts');

const USERS: NewUser[] = [
  { username: 'admin@prueba.local', password: 'Admin123!', role: 'admin' },
  {
    username: 'manager@prueba.local',
    password: 'Manager123!',
    role: 'manager',
  },
];

const FIRST_LOAD: ImportSummary = {
  filasLeidas: 120,
  cargadas: 106,
  nuevas: 106,
  yaExistian: 0,
  omitidas: 1,
  rechazadas: 13,
  conAdvertencias: 3,
  categorias: 5,
  subcategorias: 17,
  usuarios: 2,
};
const REPEATED_LOAD: ImportSummary = {
  ...FIRST_LOAD,
  nuevas: 0,
  yaExistian: 106,
};

describe('Load (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let importer: ImportService;

  const load = () => importer.load({ content: CSV, initialUsers: USERS });

  async function count(sql: string): Promise<number> {
    const [row] = await dataSource.query<{ count: number }[]>(
      `SELECT count(*)::int AS count FROM ${sql}`,
    );
    return row?.count ?? -1;
  }

  beforeAll(async () => {
    app = await createTestApp([ImportModule]);
    dataSource = app.get(DataSource);
    importer = app.get(ImportService);
  });

  beforeEach(async () => {
    await resetDatabase(dataSource);
  });

  afterAll(async () => {
    await app.close();
  });

  it('loads 120 = 106 + 1 + 13 and stores the run with every row', async () => {
    const { runId, report } = await load();

    expect(report.resumen).toEqual(FIRST_LOAD);
    expect(await count('products')).toBe(106);
    expect(await count('categories')).toBe(5);
    expect(await count('subcategories')).toBe(17);
    expect(await count('users')).toBe(2);
    await expect(
      dataSource.query(
        'SELECT result, count(*)::int AS count FROM import_rows WHERE run_id = $1 GROUP BY result ORDER BY result',
        [runId],
      ),
    ).resolves.toEqual([
      { result: 'cargada', count: 106 },
      { result: 'omitida', count: 1 },
      { result: 'rechazada', count: 13 },
    ]);
    await expect(
      dataSource.query(
        'SELECT file_sha256, summary FROM import_runs WHERE id = $1',
        [runId],
      ),
    ).resolves.toEqual([{ file_sha256: sha256(CSV), summary: FIRST_LOAD }]);
  });

  it('keeps the data of the file: leading zero, audit, UTC dates and source Id', async () => {
    await load();

    await expect(
      dataSource.query(
        `SELECT upc_code, added_by, modified_by, source_id,
                to_char(date_added AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS date_added
           FROM products WHERE upc_code IN ('010433218194', '641395376723')
          ORDER BY upc_code`,
      ),
    ).resolves.toEqual([
      {
        upc_code: '010433218194',
        added_by: 'mrivera',
        modified_by: 'mrivera',
        source_id: 102,
        date_added: '2026-03-10T15:20:00Z',
      },
      {
        upc_code: '641395376723',
        added_by: 'jlopez',
        modified_by: 'jlopez',
        source_id: 50,
        date_added: '2026-03-10T15:20:00Z',
      },
    ]);
    await expect(
      dataSource.query(`SELECT raw, issues FROM import_rows WHERE line = 116`),
    ).resolves.toEqual([
      {
        raw: '118,Cereal Maíz Azucarado 500g, Pack 2,930103105183,SNK,SNK-GAL,2026-03-10T15:20:00Z,2026-04-02T18:45:00Z,jlopez,jlopez',
        issues: [
          {
            codigo: 'FILA_MAL_FORMADA',
            mensaje:
              'Tiene 10 columnas; se esperan 9. Revisa si algún valor tiene una coma sin comillas.',
          },
        ],
      },
    ]);
  });

  it('adds nothing when it runs again: 0 new, 106 already there', async () => {
    const first = await load();

    const second = await load();

    expect(second.report.resumen).toEqual(REPEATED_LOAD);
    expect(await count('products')).toBe(106);
    expect(await count('import_runs')).toBe(2);
    await expect(
      dataSource.query(
        `SELECT count(*)::int AS count FROM import_rows a
           JOIN import_rows b ON a.line = b.line AND a.product_id = b.product_id
          WHERE a.run_id = $1 AND b.run_id = $2`,
        [first.runId, second.runId],
      ),
    ).resolves.toEqual([{ count: 106 }]);
  });

  it('never overwrites an edited product nor revives a deleted one (RN-08)', async () => {
    await load();
    const products = app.get(ProductsService);
    const ids = await products.idsByUpcIncludingDeleted([
      '778100434956',
      '795106933306',
    ]);
    const milk = ids.get('778100434956') ?? 0;
    const drink = ids.get('795106933306') ?? 0;
    await products.update(
      milk,
      {
        upcCode: '778100434956',
        upcDescription: 'Leche Entera 1 Litro',
        categoryCode: 'LAC',
        subcategoryCode: 'LAC-LEC',
      },
      'admin@prueba.local',
    );
    await products.remove(drink, 'admin@prueba.local');

    const { report } = await load();

    expect(report.resumen).toEqual(REPEATED_LOAD);
    await expect(products.get(milk)).resolves.toMatchObject({
      upcDescription: 'Leche Entera 1 Litro',
      modifiedBy: 'admin@prueba.local',
    });
    await expect(products.get(drink)).rejects.toMatchObject({
      body: { code: 'NO_ENCONTRADO' },
    });
    expect(await count('products WHERE deleted_at IS NULL')).toBe(105);
  });

  it('creates the initial users and never changes a password afterwards', async () => {
    await load();
    const login = (password: string) =>
      request(app.getHttpServer())
        .post('/auth/login')
        .send({ username: 'admin@prueba.local', password });

    await login('Admin123!').expect(200);
    await app
      .get(UsersService)
      .resetPassword('admin@prueba.local', 'NuevaClave456!');
    await load();

    await login('NuevaClave456!').expect(200);
    await login('Admin123!').expect(401);
  });

  it('rejects rows whose subcategory already lives in another category, without aborting', async () => {
    await dataSource.query("INSERT INTO categories VALUES ('LAC'), ('BEB')");
    await dataSource.query(
      "INSERT INTO subcategories VALUES ('BEB-JUG', 'LAC')",
    );

    const { report } = await load();

    const moved = report.rechazadas.filter((row) =>
      row.errores.some((error) =>
        error.mensaje.includes(
          'BEB-JUG ya existe en el catálogo dentro de LAC',
        ),
      ),
    );
    expect(moved.length).toBeGreaterThan(0);
    expect(
      report.resumen.cargadas +
        report.resumen.omitidas +
        report.resumen.rechazadas,
    ).toBe(120);
    expect(await count("products WHERE subcategory_code = 'BEB-JUG'")).toBe(0);
  });

  it('rolls everything back when a step fails inside the transaction', async () => {
    const runs = app.get(ImportRunsRepository);
    const saveRows = jest
      .spyOn(runs, 'saveRows')
      .mockRejectedValueOnce(new Error('falla simulada'));

    await expect(load()).rejects.toThrow('falla simulada');
    saveRows.mockRestore();

    for (const table of [
      'products',
      'categories',
      'subcategories',
      'users',
      'import_runs',
      'import_rows',
    ]) {
      expect(await count(table)).toBe(0);
    }
  });

  it('serializes two loads at the same time: one adds, the other finds everything', async () => {
    const results = await Promise.all([load(), load()]);

    expect(
      results.map(({ report }) => report.resumen.nuevas).sort((a, b) => a - b),
    ).toEqual([0, 106]);
    expect(await count('products')).toBe(106);
  });

  describe('npm run load', () => {
    const workDir = mkdtempSync(join(tmpdir(), 'load-e2e-'));
    const env = {
      ...parseEnv(readFileSync(join(API_ROOT, '..', '.env'), 'utf8')),
      ...process.env,
    };

    afterAll(() => {
      rmSync(workDir, { recursive: true, force: true });
    });

    function runLoad(
      args: readonly string[],
    ): Promise<{ code: number | null; output: string }> {
      return new Promise((resolve, reject) => {
        const child = spawn(TS_NODE, ['--transpile-only', COMMAND, ...args], {
          cwd: workDir,
          env,
        });
        let output = '';
        child.stdout.on(
          'data',
          (chunk: Buffer) => (output += chunk.toString()),
        );
        child.stderr.on(
          'data',
          (chunk: Buffer) => (output += chunk.toString()),
        );
        child.on('error', reject);
        child.on('close', (code) => resolve({ code, output }));
      });
    }

    it('prints the summary and writes the full report', async () => {
      const result = await runLoad([CSV_PATH]);

      expect(result.code).toBe(0);
      expect(result.output).toContain('Filas leídas:     120');
      expect(result.output).toContain(
        'Cargadas:         106 (nuevas 106, ya existían 0)',
      );
      const reportPath = /Reporte completo: (\S+)/.exec(result.output)?.[1];
      expect(reportPath).toMatch(/^reports\/carga-\d+\.json$/);
      const report = JSON.parse(
        readFileSync(join(workDir, reportPath ?? ''), 'utf8'),
      ) as { resumen: ImportSummary; rechazadas: unknown[] };
      expect(report.resumen).toEqual(FIRST_LOAD);
      expect(report.rechazadas).toHaveLength(13);
    });

    it('exits with 1 and loads nothing when the file does not exist', async () => {
      const result = await runLoad([join(workDir, 'no-existe.csv')]);

      expect(result.code).toBe(1);
      expect(result.output).toContain('No existe el archivo');
      expect(await count('import_runs')).toBe(0);
    });

    it('exits with 2 with more than one argument', async () => {
      const result = await runLoad(['a.csv', 'b.csv']);

      expect(result.code).toBe(2);
      expect(result.output).toContain('Uso: npm run load [-- <archivo.csv>]');
    });
  });
});

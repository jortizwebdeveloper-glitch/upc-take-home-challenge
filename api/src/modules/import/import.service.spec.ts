import { TransactionRunner } from '../../core/database/transaction-runner';
import { sha256 } from '../../shared/crypto/crypto';
import { type CatalogService } from '../catalog/catalog.service';
import { type ProductsService } from '../products/products.service';
import { type NewUser, type UsersService } from '../users/users.service';
import { ImportFileError } from './domain/csv-source';
import { type NewProduct } from '../products/domain/products.repository';
import {
  ImportRunsRepository,
  type NewImportRow,
  type NewImportRun,
} from './domain/import-runs.repository';
import { ImportService } from './import.service';
import { CsvParseSource } from './infrastructure/csv-parse.source';

const HEADER =
  'Id,UpcDescription,UpcCode,CategoryCode,SubCategoryCode,DateAdded,UpdatedDate,AddedBy,ModifiedBy';
const CSV = [
  HEADER,
  '2,Leche Entera 1L,778100434956,LAC,LAC-LEC,2026-01-19T13:52:50Z,2026-01-31T14:36:50Z,mrivera,kmartinez',
  '102,Agua Mineral 1.5L,010433218194,BEB,BEB-AGU,2026-03-10T15:20:00Z,2026-04-02T18:45:00Z,mrivera,mrivera',
  '2,Leche Entera 1L,778100434956,LAC,LAC-LEC,2026-01-19T13:52:50Z,2026-01-31T14:36:50Z,mrivera,kmartinez',
  '103,Agua Mineral 1.5L Pack 6,10433218194,BEB,BEB-AGU,2026-03-10T15:20:00Z,2026-04-02T18:45:00Z,mrivera,mrivera',
].join('\n');
const USERS: NewUser[] = [
  { username: 'admin@prueba.local', password: 'Admin123!', role: 'admin' },
  {
    username: 'manager@prueba.local',
    password: 'Manager123!',
    role: 'manager',
  },
];

class RecordingTransaction extends TransactionRunner {
  active = false;
  runs = 0;

  async run<T>(work: () => Promise<T>): Promise<T> {
    this.runs += 1;
    this.active = true;
    try {
      return await work();
    } finally {
      this.active = false;
    }
  }
}

class Harness {
  readonly transaction = new RecordingTransaction();
  readonly calls: string[] = [];
  readonly products = new Map<string, number>();
  readonly subcategories = new Map<string, string>();
  readonly runs: NewImportRun[] = [];
  readonly rows: NewImportRow[][] = [];

  private track(name: string): void {
    this.calls.push(this.transaction.active ? name : `${name} (fuera)`);
  }

  readonly service = new ImportService(
    new CsvParseSource(),
    new (class extends ImportRunsRepository {
      constructor(private readonly harness: Harness) {
        super();
      }
      lockImports(): Promise<void> {
        this.harness.track('lock');
        return Promise.resolve();
      }
      createRun(run: NewImportRun): Promise<number> {
        this.harness.track('createRun');
        this.harness.runs.push(run);
        return Promise.resolve(this.harness.runs.length);
      }
      saveRows(_runId: number, rows: readonly NewImportRow[]): Promise<void> {
        this.harness.track('saveRows');
        this.harness.rows.push([...rows]);
        return Promise.resolve();
      }
    })(this),
    this.transaction,
    {
      categoriesOfSubcategories: () => {
        this.track('categoriesOfSubcategories');
        return Promise.resolve(new Map(this.subcategories));
      },
      addMissing: (
        _categories: string[],
        subcategories: { code: string; categoryCode: string }[],
      ) => {
        this.track('addMissing');
        for (const { code, categoryCode } of subcategories) {
          this.subcategories.set(code, categoryCode);
        }
        return Promise.resolve();
      },
    } as unknown as CatalogService,
    {
      idsByUpcIncludingDeleted: () => {
        this.track('idsByUpc');
        return Promise.resolve(new Map(this.products));
      },
      importProducts: (products: NewProduct[]) => {
        this.track('importProducts');
        for (const { upcCode } of products) {
          this.products.set(upcCode, this.products.size + 1);
        }
        return Promise.resolve(
          new Map(
            products.map(({ upcCode }) => [
              upcCode,
              this.products.get(upcCode),
            ]),
          ),
        );
      },
    } as unknown as ProductsService,
    {
      ensureUser: (user: NewUser) => {
        this.track(`ensureUser ${user.role}`);
        return Promise.resolve('created');
      },
    } as unknown as UsersService,
  );
}

describe('ImportService', () => {
  it('does everything in one transaction, taking the lock first', async () => {
    const harness = new Harness();

    const { runId, report } = await harness.service.load({
      content: CSV,
      initialUsers: USERS,
    });

    expect(runId).toBe(1);
    expect(harness.transaction.runs).toBe(1);
    expect(harness.calls).toEqual([
      'lock',
      'categoriesOfSubcategories',
      'idsByUpc',
      'addMissing',
      'importProducts',
      'ensureUser admin',
      'ensureUser manager',
      'createRun',
      'saveRows',
    ]);
    expect(report.resumen).toMatchObject({
      filasLeidas: 4,
      cargadas: 2,
      nuevas: 2,
      yaExistian: 0,
      omitidas: 1,
      rechazadas: 1,
      usuarios: 2,
    });
    expect(harness.runs[0]).toEqual({
      fileSha256: sha256(CSV),
      summary: report.resumen,
    });
    expect(harness.rows[0]?.map((row) => [row.line, row.result])).toEqual([
      [2, 'cargada'],
      [3, 'cargada'],
      [4, 'omitida'],
      [5, 'rechazada'],
    ]);
    expect(report.rechazadas[0]?.errores[0]?.mensaje).toContain(
      'que ya existe (línea 3, Id 102)',
    );
  });

  it('adds nothing when the same file is loaded again', async () => {
    const harness = new Harness();
    await harness.service.load({ content: CSV, initialUsers: USERS });

    const { report } = await harness.service.load({
      content: CSV,
      initialUsers: USERS,
    });

    expect(report.resumen).toMatchObject({
      cargadas: 2,
      nuevas: 0,
      yaExistian: 2,
      omitidas: 1,
      rechazadas: 1,
    });
    expect(harness.products.size).toBe(2);
    expect(
      harness.rows[1]
        ?.filter((row) => row.result === 'cargada')
        .map((row) => row.productId),
    ).toEqual([1, 2]);
  });

  it('refuses a file with another header before opening the transaction', async () => {
    const harness = new Harness();

    await expect(
      harness.service.load({
        content: CSV.replace('UpcCode', 'Upc'),
        initialUsers: USERS,
      }),
    ).rejects.toThrow(ImportFileError);
    expect(harness.transaction.runs).toBe(0);
    expect(harness.calls).toEqual([]);
  });
});

import { Injectable } from '@nestjs/common';
import { TransactionRunner } from '../../core/database/transaction-runner';
import { sha256 } from '../../shared/crypto/crypto';
import { CatalogService } from '../catalog/catalog.service';
import { ProductsService } from '../products/products.service';
import { type NewUser, UsersService } from '../users/users.service';
import { CsvSource, ImportFileError } from './domain/csv-source';
import { planImport } from './domain/import-plan.rules';
import { ImportRunsRepository } from './domain/import-runs.repository';
import {
  reconcile,
  subcategoryCodesOf,
  upcCodesOf,
} from './domain/reconcile.rules';
import {
  buildReport,
  type ImportReport,
  importRows,
} from './domain/report.rules';
import { headerProblem } from './domain/row.rules';

export interface ImportRequest {
  readonly content: string;
  readonly initialUsers: readonly NewUser[];
}

export interface ImportResult {
  readonly runId: number;
  readonly report: ImportReport;
}

@Injectable()
export class ImportService {
  constructor(
    private readonly csv: CsvSource,
    private readonly runs: ImportRunsRepository,
    private readonly transaction: TransactionRunner,
    private readonly catalog: CatalogService,
    private readonly products: ProductsService,
    private readonly users: UsersService,
  ) {}

  async load({ content, initialUsers }: ImportRequest): Promise<ImportResult> {
    const { header, records } = this.csv.read(content);
    const problem = headerProblem(header);
    if (problem) {
      throw new ImportFileError(problem);
    }
    const plan = planImport(records);

    return this.transaction.run(async () => {
      await this.runs.lockImports();

      const outcome = reconcile(plan, {
        subcategoryCategories: await this.catalog.categoriesOfSubcategories(
          subcategoryCodesOf(plan),
        ),
        productIds: await this.products.idsByUpcIncludingDeleted(
          upcCodesOf(plan),
        ),
      });

      await this.catalog.addMissing(outcome.categories, outcome.subcategories);
      const insertedIds = await this.products.importProducts(
        outcome.loaded
          .filter((row) => row.existingProductId === null)
          .map(({ product }) => ({ ...product })),
      );
      for (const user of initialUsers) {
        await this.users.ensureUser(user);
      }

      const report = buildReport(outcome, initialUsers.length);
      const runId = await this.runs.createRun({
        fileSha256: sha256(content),
        summary: report.resumen,
      });
      await this.runs.saveRows(
        runId,
        importRows(outcome, records, insertedIds),
      );

      return { runId, report };
    });
  }
}

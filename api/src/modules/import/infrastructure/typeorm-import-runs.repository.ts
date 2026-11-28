import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { inTransaction } from '../../../core/database/typeorm-transaction-runner';
import {
  ImportRunsRepository,
  type NewImportRow,
  type NewImportRun,
} from '../domain/import-runs.repository';
import { ImportRowRecord } from '../import-row.entity';
import { ImportRun } from '../import-run.entity';

const IMPORT_LOCK_KEY = 'productos_upc.import';

@Injectable()
export class TypeOrmImportRunsRepository extends ImportRunsRepository {
  constructor(
    @InjectRepository(ImportRun) private readonly runs: Repository<ImportRun>,
    @InjectRepository(ImportRowRecord)
    private readonly rows: Repository<ImportRowRecord>,
  ) {
    super();
  }

  private get runsStore(): Repository<ImportRun> {
    return inTransaction(this.runs);
  }

  private get rowsStore(): Repository<ImportRowRecord> {
    return inTransaction(this.rows);
  }

  async lockImports(): Promise<void> {
    await this.runsStore.query('SELECT pg_advisory_xact_lock(hashtext($1))', [
      IMPORT_LOCK_KEY,
    ]);
  }

  async createRun(run: NewImportRun): Promise<number> {
    const result = await this.runsStore.insert({
      fileSha256: run.fileSha256,
      summary: run.summary,
    });
    const [identifier] = result.identifiers as { id: number }[];
    if (identifier === undefined) {
      throw new Error('The import run was not created');
    }
    return identifier.id;
  }

  async saveRows(runId: number, rows: readonly NewImportRow[]): Promise<void> {
    if (rows.length === 0) {
      return;
    }

    await this.rowsStore.insert(
      rows.map((row) => ({
        runId,
        line: row.line,
        raw: row.raw,
        result: row.result,
        issues: row.issues,
        productId: row.productId,
      })),
    );
  }
}

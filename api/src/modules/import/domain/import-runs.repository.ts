export type RowResult = 'cargada' | 'omitida' | 'rechazada';

export interface NewImportRow {
  readonly line: number;
  readonly raw: string;
  readonly result: RowResult;
  readonly issues: readonly object[];
  readonly productId: number | null;
}

export interface NewImportRun {
  readonly fileSha256: string;
  readonly summary: object;
}

export abstract class ImportRunsRepository {
  abstract lockImports(): Promise<void>;

  abstract createRun(run: NewImportRun): Promise<number>;

  abstract saveRows(
    runId: number,
    rows: readonly NewImportRow[],
  ): Promise<void>;
}

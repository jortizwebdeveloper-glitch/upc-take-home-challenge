import { type SourceRow } from './import-row';

export interface CsvRecord extends SourceRow {
  readonly raw: string;
}

export interface CsvContent {
  readonly header: readonly string[];
  readonly records: readonly CsvRecord[];
}

export class ImportFileError extends Error {}

export abstract class CsvSource {
  abstract read(content: string): CsvContent;
}

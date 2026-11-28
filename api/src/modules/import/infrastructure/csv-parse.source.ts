import { Injectable } from '@nestjs/common';
import { CsvError, parse } from 'csv-parse/sync';
import {
  type CsvContent,
  type CsvRecord,
  CsvSource,
  ImportFileError,
} from '../domain/csv-source';

interface ParsedRecord {
  readonly record: string[];
  readonly raw: string;
  readonly info: { readonly lines: number };
}

const LEADING_EMPTY_LINES = /^(?:\r?\n)+/;
const TRAILING_DELIMITER = /(?:\r\n|\r|\n)$/;

function toRecord({ record, raw, info }: ParsedRecord): CsvRecord {
  const text = raw
    .replace(LEADING_EMPTY_LINES, '')
    .replace(TRAILING_DELIMITER, '');
  const innerLineBreaks = text.split('\n').length - 1;

  return { line: info.lines - innerLineBreaks, values: record, raw: text };
}

@Injectable()
export class CsvParseSource extends CsvSource {
  read(content: string): CsvContent {
    let parsed: ParsedRecord[];
    try {
      parsed = parse(content, {
        bom: true,
        info: true,
        raw: true,
        relax_column_count: true,
        relax_quotes: true,
        skip_empty_lines: true,
      }) as unknown as ParsedRecord[];
    } catch (error) {
      if (error instanceof CsvError) {
        throw new ImportFileError(
          `No se pudo leer el archivo CSV: ${error.message}. No se cargó nada.`,
        );
      }
      throw error;
    }

    const [header, ...records] = parsed.map(toRecord);
    return { header: header?.values ?? [], records };
  }
}

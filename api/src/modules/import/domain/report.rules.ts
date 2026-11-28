import { type CsvRecord } from './csv-source';
import { type ImportIssue, type SourceColumn } from './import-row';
import { type NewImportRow } from './import-runs.repository';
import { type ImportOutcome } from './reconcile.rules';

export interface ImportSummary {
  readonly filasLeidas: number;
  readonly cargadas: number;
  readonly nuevas: number;
  readonly yaExistian: number;
  readonly omitidas: number;
  readonly rechazadas: number;
  readonly conAdvertencias: number;
  readonly categorias: number;
  readonly subcategorias: number;
  readonly usuarios: number;
}

export interface ReportIssue {
  readonly codigo: string;
  readonly campo?: SourceColumn;
  readonly mensaje: string;
}

export interface ImportReport {
  readonly resumen: ImportSummary;
  readonly rechazadas: readonly {
    readonly linea: number;
    readonly idOrigen: string;
    readonly upc: string | null;
    readonly errores: readonly ReportIssue[];
  }[];
  readonly omitidas: readonly {
    readonly linea: number;
    readonly idOrigen: string;
    readonly codigo: string;
    readonly mensaje: string;
  }[];
  readonly advertencias: readonly {
    readonly linea: number;
    readonly idOrigen: string;
    readonly codigo: string;
    readonly campo?: SourceColumn;
    readonly accion: string;
  }[];
}

function toReportIssue({
  code,
  field,
  message,
}: ImportIssue<string>): ReportIssue {
  return field
    ? { codigo: code, campo: field, mensaje: message }
    : { codigo: code, mensaje: message };
}

export function buildReport(
  outcome: ImportOutcome,
  users: number,
): ImportReport {
  const fresh = outcome.loaded.filter((row) => row.existingProductId === null);

  return {
    resumen: {
      filasLeidas: outcome.read,
      cargadas: outcome.loaded.length,
      nuevas: fresh.length,
      yaExistian: outcome.loaded.length - fresh.length,
      omitidas: outcome.omitted.length,
      rechazadas: outcome.rejected.length,
      conAdvertencias: outcome.loaded.filter((row) => row.warnings.length > 0)
        .length,
      categorias: outcome.categories.length,
      subcategorias: outcome.subcategories.length,
      usuarios: users,
    },
    rechazadas: outcome.rejected.map((row) => ({
      linea: row.line,
      idOrigen: row.sourceId,
      upc: row.upcCode,
      errores: row.errors.map(toReportIssue),
    })),
    omitidas: outcome.omitted.map((row) => ({
      linea: row.line,
      idOrigen: row.sourceId,
      codigo: row.reason.code,
      mensaje: row.reason.message,
    })),
    advertencias: outcome.loaded.flatMap((row) =>
      row.warnings.map(({ code, field, message }) => ({
        linea: row.line,
        idOrigen: row.sourceId,
        codigo: code,
        ...(field ? { campo: field } : {}),
        accion: message,
      })),
    ),
  };
}

export function importRows(
  outcome: ImportOutcome,
  records: readonly CsvRecord[],
  insertedIds: ReadonlyMap<string, number>,
): NewImportRow[] {
  const results = new Map<number, Omit<NewImportRow, 'line' | 'raw'>>();

  for (const row of outcome.loaded) {
    const productId =
      row.existingProductId ?? insertedIds.get(row.product.upcCode);
    if (productId === undefined) {
      throw new Error(`No product id for line ${row.line}`);
    }
    results.set(row.line, {
      result: 'cargada',
      issues: row.warnings.map(toReportIssue),
      productId,
    });
  }
  for (const row of outcome.omitted) {
    results.set(row.line, {
      result: 'omitida',
      issues: [toReportIssue(row.reason)],
      productId: null,
    });
  }
  for (const row of outcome.rejected) {
    results.set(row.line, {
      result: 'rechazada',
      issues: row.errors.map(toReportIssue),
      productId: null,
    });
  }

  return records.map(({ line, raw }) => {
    const result = results.get(line);
    if (!result) {
      throw new Error(`Line ${line} has no result`);
    }
    return { line, raw, ...result };
  });
}

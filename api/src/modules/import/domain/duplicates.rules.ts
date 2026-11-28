import {
  type ImportedProduct,
  type ImportIssue,
  type RowReference,
  type WarningIssue,
} from './import-row';

export interface Candidate extends RowReference {
  readonly product: ImportedProduct;
}

export interface DuplicateOf<Row extends Candidate> {
  readonly row: Row;
  readonly of: Row;
}

export interface DuplicateSplit<Row extends Candidate> {
  readonly unique: Row[];
  readonly identical: DuplicateOf<Row>[];
  readonly conflicts: DuplicateOf<Row>[];
}

export function sameProduct(a: ImportedProduct, b: ImportedProduct): boolean {
  return (
    a.upcCode === b.upcCode &&
    a.upcDescription === b.upcDescription &&
    a.categoryCode === b.categoryCode &&
    a.subcategoryCode === b.subcategoryCode &&
    a.dateAdded.getTime() === b.dateAdded.getTime() &&
    a.updatedDate.getTime() === b.updatedDate.getTime() &&
    a.addedBy === b.addedBy &&
    a.modifiedBy === b.modifiedBy
  );
}

export function splitDuplicates<Row extends Candidate>(
  rows: readonly Row[],
): DuplicateSplit<Row> {
  const firstByUpc = new Map<string, Row>();
  const split: DuplicateSplit<Row> = {
    unique: [],
    identical: [],
    conflicts: [],
  };

  for (const row of rows) {
    const first = firstByUpc.get(row.product.upcCode);
    if (!first) {
      firstByUpc.set(row.product.upcCode, row);
      split.unique.push(row);
    } else if (sameProduct(first.product, row.product)) {
      split.identical.push({ row, of: first });
    } else {
      split.conflicts.push({ row, of: first });
    }
  }

  return split;
}

export function rowLabel(row: RowReference): string {
  return row.sourceId.length > 0
    ? `línea ${row.line}, Id ${row.sourceId}`
    : `línea ${row.line}`;
}

export function identicalIssue(
  of: RowReference,
): ImportIssue<'DUPLICADO_IDENTICO'> {
  return {
    code: 'DUPLICADO_IDENTICO',
    field: 'UpcCode',
    message: `Idéntica a la línea ${of.line}; no se pierde información.`,
  };
}

export function conflictIssue(of: RowReference): ImportIssue<'UPC_DUPLICADO'> {
  return {
    code: 'UPC_DUPLICADO',
    field: 'UpcCode',
    message: `El código ya entró en una fila anterior (${rowLabel(of)}) con otros datos.`,
  };
}

export function repeatedSourceIdWarnings(
  rows: readonly RowReference[],
): Map<number, WarningIssue> {
  const firstLine = new Map<string, number>();
  const warnings = new Map<number, WarningIssue>();

  for (const row of rows) {
    if (row.sourceId.length === 0) {
      continue;
    }
    const line = firstLine.get(row.sourceId);
    if (line === undefined) {
      firstLine.set(row.sourceId, row.line);
    } else {
      warnings.set(row.line, {
        code: 'ID_ORIGEN_REPETIDO',
        field: 'Id',
        message: `El Id ${row.sourceId} ya apareció en la línea ${line}; el producto se identifica por su código UPC.`,
      });
    }
  }

  return warnings;
}

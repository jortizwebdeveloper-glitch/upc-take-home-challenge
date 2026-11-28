import {
  conflictIssue,
  identicalIssue,
  repeatedSourceIdWarnings,
  rowLabel,
  splitDuplicates,
} from './duplicates.rules';
import {
  type OmittedRow,
  type RejectedRow,
  type RejectionIssue,
  type SourceRow,
  type ValidRow,
} from './import-row';
import { checkRow } from './row.rules';
import {
  majorityProblem,
  subcategoryVerdicts,
} from './subcategory-majority.rules';

export interface PlannedSubcategory {
  readonly code: string;
  readonly categoryCode: string;
}

export interface ImportPlan {
  readonly read: number;
  readonly loaded: readonly ValidRow[];
  readonly omitted: readonly OmittedRow[];
  readonly rejected: readonly RejectedRow[];
  readonly categories: readonly string[];
  readonly subcategories: readonly PlannedSubcategory[];
}

export function catalogOf(loaded: readonly ValidRow[]): {
  categories: string[];
  subcategories: PlannedSubcategory[];
} {
  const subcategories = new Map<string, string>();
  for (const { product } of loaded) {
    subcategories.set(product.subcategoryCode, product.categoryCode);
  }

  return {
    categories: [...new Set(subcategories.values())].sort(),
    subcategories: [...subcategories]
      .map(([code, categoryCode]) => ({ code, categoryCode }))
      .sort((a, b) => a.code.localeCompare(b.code)),
  };
}

export const byLine = (
  a: { readonly line: number },
  b: { readonly line: number },
): number => a.line - b.line;

function rejectedFrom(row: ValidRow, issue: RejectionIssue): RejectedRow {
  return {
    line: row.line,
    sourceId: row.sourceId,
    upcCode: row.product.upcCode,
    errors: [issue],
  };
}

function pointToExistingCode(
  row: RejectedRow,
  loadedByUpc: ReadonlyMap<string, ValidRow>,
): RejectedRow {
  return {
    ...row,
    errors: row.errors.map((issue) => {
      if (issue.code !== 'UPC_FORMATO_INVALIDO' || !issue.suggestion) {
        return issue;
      }
      const existing = loadedByUpc.get(issue.suggestion);
      return existing
        ? {
            ...issue,
            message: `Tiene 11 dígitos. Con un cero a la izquierda sería ${issue.suggestion}, que ya existe (${rowLabel(existing)}).`,
          }
        : issue;
    }),
  };
}

export function planImport(rows: readonly SourceRow[]): ImportPlan {
  const rejected: RejectedRow[] = [];
  const valid: ValidRow[] = [];
  for (const checked of [...rows].sort(byLine).map(checkRow)) {
    if (checked.status === 'valid') {
      valid.push(checked.row);
    } else {
      rejected.push(checked.row);
    }
  }

  const verdicts = subcategoryVerdicts(valid.map((row) => row.product));
  const classified: ValidRow[] = [];
  for (const row of valid) {
    const problem = majorityProblem(row.product, verdicts);
    if (problem) {
      rejected.push(rejectedFrom(row, problem));
    } else {
      classified.push(row);
    }
  }

  const { unique, identical, conflicts } = splitDuplicates(classified);
  for (const { row, of } of conflicts) {
    rejected.push(rejectedFrom(row, conflictIssue(of)));
  }

  const idWarnings = repeatedSourceIdWarnings(unique);
  const loaded = unique.map((row) => {
    const warning = idWarnings.get(row.line);
    return warning ? { ...row, warnings: [...row.warnings, warning] } : row;
  });
  const loadedByUpc = new Map(loaded.map((row) => [row.product.upcCode, row]));

  return {
    read: rows.length,
    loaded,
    omitted: identical.map(({ row, of }) => ({
      line: row.line,
      sourceId: row.sourceId,
      upcCode: row.product.upcCode,
      reason: identicalIssue(of),
      duplicateOf: of.line,
    })),
    rejected: rejected
      .map((row) => pointToExistingCode(row, loadedByUpc))
      .sort(byLine),
    ...catalogOf(loaded),
  };
}

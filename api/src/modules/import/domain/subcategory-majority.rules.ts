import { type ImportIssue } from './import-row';

export interface Classification {
  readonly categoryCode: string;
  readonly subcategoryCode: string;
}

export type SubcategoryVerdict =
  | {
      readonly kind: 'majority';
      readonly categoryCode: string;
      readonly counts: ReadonlyMap<string, number>;
    }
  | {
      readonly kind: 'tie';
      readonly leaders: readonly string[];
      readonly count: number;
    };

export function subcategoryVerdicts(
  rows: readonly Classification[],
): Map<string, SubcategoryVerdict> {
  const counts = new Map<string, Map<string, number>>();
  for (const { categoryCode, subcategoryCode } of rows) {
    const byCategory = counts.get(subcategoryCode) ?? new Map<string, number>();
    byCategory.set(categoryCode, (byCategory.get(categoryCode) ?? 0) + 1);
    counts.set(subcategoryCode, byCategory);
  }

  return new Map(
    [...counts].map(([subcategoryCode, byCategory]) => {
      const highest = Math.max(...byCategory.values());
      const leaders = [...byCategory]
        .filter(([, count]) => count === highest)
        .map(([categoryCode]) => categoryCode)
        .sort();
      const [leader] = leaders;
      const verdict: SubcategoryVerdict =
        leaders.length === 1 && leader
          ? { kind: 'majority', categoryCode: leader, counts: byCategory }
          : { kind: 'tie', leaders, count: highest };
      return [subcategoryCode, verdict];
    }),
  );
}

function rows(count: number): string {
  return count === 1 ? '1 fila' : `${count} filas`;
}

function joinWithY(items: readonly string[]): string {
  return items.length <= 1
    ? items.join('')
    : `${items.slice(0, -1).join(', ')} y ${items.at(-1) ?? ''}`;
}

export function majorityProblem(
  row: Classification,
  verdicts: ReadonlyMap<string, SubcategoryVerdict>,
): ImportIssue<'SUBCATEGORIA_NO_PERTENECE'> | null {
  const verdict = verdicts.get(row.subcategoryCode);
  if (!verdict) {
    throw new Error(`No verdict for the subcategory ${row.subcategoryCode}`);
  }

  if (verdict.kind === 'tie') {
    return {
      code: 'SUBCATEGORIA_NO_PERTENECE',
      field: 'SubCategoryCode',
      message: `La subcategoría ${row.subcategoryCode} aparece en ${joinWithY(verdict.leaders)} con ${rows(verdict.count)} cada una; no hay mayoría para saber a qué categoría pertenece.`,
    };
  }

  if (verdict.categoryCode === row.categoryCode) {
    return null;
  }

  return {
    code: 'SUBCATEGORIA_NO_PERTENECE',
    field: 'SubCategoryCode',
    message: `La subcategoría ${row.subcategoryCode} pertenece a ${verdict.categoryCode} (${rows(verdict.counts.get(verdict.categoryCode) ?? 0)} contra ${verdict.counts.get(row.categoryCode) ?? 0}).`,
  };
}

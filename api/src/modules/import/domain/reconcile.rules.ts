import { type OmittedRow, type RejectedRow, type ValidRow } from './import-row';
import {
  byLine,
  catalogOf,
  type ImportPlan,
  type PlannedSubcategory,
} from './import-plan.rules';

export interface ExistingState {
  readonly subcategoryCategories: ReadonlyMap<string, string>;
  readonly productIds: ReadonlyMap<string, number>;
}

export interface LoadedRow extends ValidRow {
  readonly existingProductId: number | null;
}

export interface ImportOutcome {
  readonly read: number;
  readonly loaded: readonly LoadedRow[];
  readonly omitted: readonly OmittedRow[];
  readonly rejected: readonly RejectedRow[];
  readonly categories: readonly string[];
  readonly subcategories: readonly PlannedSubcategory[];
}

export function reconcile(
  plan: ImportPlan,
  existing: ExistingState,
): ImportOutcome {
  const rejected: RejectedRow[] = [...plan.rejected];
  const loaded: LoadedRow[] = [];

  for (const row of plan.loaded) {
    const { categoryCode, subcategoryCode, upcCode } = row.product;
    const storedCategory = existing.subcategoryCategories.get(subcategoryCode);
    if (storedCategory !== undefined && storedCategory !== categoryCode) {
      rejected.push({
        line: row.line,
        sourceId: row.sourceId,
        upcCode,
        errors: [
          {
            code: 'SUBCATEGORIA_NO_PERTENECE',
            field: 'SubCategoryCode',
            message: `La subcategoría ${subcategoryCode} ya existe en el catálogo dentro de ${storedCategory}.`,
          },
        ],
      });
    } else {
      loaded.push({
        ...row,
        existingProductId: existing.productIds.get(upcCode) ?? null,
      });
    }
  }

  return {
    read: plan.read,
    loaded,
    omitted: plan.omitted,
    rejected: rejected.sort(byLine),
    ...catalogOf(loaded),
  };
}

export function upcCodesOf(plan: ImportPlan): string[] {
  return plan.loaded.map((row) => row.product.upcCode);
}

export function subcategoryCodesOf(plan: ImportPlan): string[] {
  return plan.subcategories.map((subcategory) => subcategory.code);
}

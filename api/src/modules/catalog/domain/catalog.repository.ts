export interface CategoryView {
  readonly code: string;
}

export interface SubcategoryView {
  readonly code: string;
  readonly categoryCode: string;
}

export abstract class CatalogRepository {
  abstract findCategories(): Promise<CategoryView[]>;

  abstract categoryExists(code: string): Promise<boolean>;

  abstract findSubcategories(categoryCode: string): Promise<SubcategoryView[]>;

  abstract subcategoryBelongs(
    categoryCode: string,
    subcategoryCode: string,
  ): Promise<boolean>;

  abstract findSubcategoriesByCode(
    codes: readonly string[],
  ): Promise<SubcategoryView[]>;

  abstract insertMissing(
    categories: readonly string[],
    subcategories: readonly SubcategoryView[],
  ): Promise<void>;
}

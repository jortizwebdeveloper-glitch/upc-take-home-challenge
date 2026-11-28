import { Injectable } from '@nestjs/common';
import { AppException } from '../../core/errors/app.exception';
import { normalizeCatalogCode } from './domain/catalog-code.rules';
import {
  CatalogRepository,
  type CategoryView,
  type SubcategoryView,
} from './domain/catalog.repository';

@Injectable()
export class CatalogService {
  constructor(private readonly catalog: CatalogRepository) {}

  listCategories(): Promise<CategoryView[]> {
    return this.catalog.findCategories();
  }

  async listSubcategories(rawCategoryCode: string): Promise<SubcategoryView[]> {
    const categoryCode = normalizeCatalogCode(rawCategoryCode);
    if (!(await this.catalog.categoryExists(categoryCode))) {
      throw new AppException('NO_ENCONTRADO');
    }

    return this.catalog.findSubcategories(categoryCode);
  }

  subcategoryBelongs(
    categoryCode: string,
    subcategoryCode: string,
  ): Promise<boolean> {
    return this.catalog.subcategoryBelongs(
      normalizeCatalogCode(categoryCode),
      normalizeCatalogCode(subcategoryCode),
    );
  }

  async categoriesOfSubcategories(
    codes: readonly string[],
  ): Promise<Map<string, string>> {
    const found = await this.catalog.findSubcategoriesByCode(codes);
    return new Map(found.map((row) => [row.code, row.categoryCode]));
  }

  addMissing(
    categories: readonly string[],
    subcategories: readonly SubcategoryView[],
  ): Promise<void> {
    return this.catalog.insertMissing(categories, subcategories);
  }
}

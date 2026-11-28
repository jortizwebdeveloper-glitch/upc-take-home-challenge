import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { inTransaction } from '../../../core/database/typeorm-transaction-runner';
import { Category } from '../category.entity';
import {
  CatalogRepository,
  type CategoryView,
  type SubcategoryView,
} from '../domain/catalog.repository';
import { Subcategory } from '../subcategory.entity';

@Injectable()
export class TypeOrmCatalogRepository extends CatalogRepository {
  constructor(
    @InjectRepository(Category)
    private readonly categories: Repository<Category>,
    @InjectRepository(Subcategory)
    private readonly subcategories: Repository<Subcategory>,
  ) {
    super();
  }

  private get categoriesStore(): Repository<Category> {
    return inTransaction(this.categories);
  }

  private get subcategoriesStore(): Repository<Subcategory> {
    return inTransaction(this.subcategories);
  }

  findCategories(): Promise<CategoryView[]> {
    return this.categoriesStore.find({
      select: { code: true },
      order: { code: 'ASC' },
    });
  }

  categoryExists(code: string): Promise<boolean> {
    return this.categoriesStore.existsBy({ code });
  }

  subcategoryBelongs(
    categoryCode: string,
    subcategoryCode: string,
  ): Promise<boolean> {
    return this.subcategoriesStore.existsBy({
      categoryCode,
      code: subcategoryCode,
    });
  }

  findSubcategories(categoryCode: string): Promise<SubcategoryView[]> {
    return this.subcategoriesStore.find({
      select: { code: true, categoryCode: true },
      where: { categoryCode },
      order: { code: 'ASC' },
    });
  }

  findSubcategoriesByCode(
    codes: readonly string[],
  ): Promise<SubcategoryView[]> {
    if (codes.length === 0) {
      return Promise.resolve([]);
    }

    return this.subcategoriesStore.find({
      select: { code: true, categoryCode: true },
      where: { code: In([...codes]) },
    });
  }

  async insertMissing(
    categories: readonly string[],
    subcategories: readonly SubcategoryView[],
  ): Promise<void> {
    if (categories.length > 0) {
      await this.categoriesStore
        .createQueryBuilder()
        .insert()
        .values(categories.map((code) => ({ code })))
        .orIgnore()
        .execute();
    }

    if (subcategories.length > 0) {
      await this.subcategoriesStore
        .createQueryBuilder()
        .insert()
        .values(
          subcategories.map(({ code, categoryCode }) => ({
            code,
            categoryCode,
          })),
        )
        .orIgnore()
        .execute();
    }
  }
}

import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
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

  findCategories(): Promise<CategoryView[]> {
    return this.categories.find({
      select: { code: true },
      order: { code: 'ASC' },
    });
  }

  categoryExists(code: string): Promise<boolean> {
    return this.categories.existsBy({ code });
  }

  subcategoryBelongs(
    categoryCode: string,
    subcategoryCode: string,
  ): Promise<boolean> {
    return this.subcategories.existsBy({ categoryCode, code: subcategoryCode });
  }

  findSubcategories(categoryCode: string): Promise<SubcategoryView[]> {
    return this.subcategories.find({
      select: { code: true, categoryCode: true },
      where: { categoryCode },
      order: { code: 'ASC' },
    });
  }
}

import { AppException } from '../../core/errors/app.exception';
import { CatalogService } from './catalog.service';
import {
  CatalogRepository,
  type CategoryView,
  type SubcategoryView,
} from './domain/catalog.repository';

class InMemoryCatalog extends CatalogRepository {
  readonly requested: string[] = [];

  constructor(
    private readonly categories: CategoryView[],
    private readonly subcategories: SubcategoryView[],
  ) {
    super();
  }

  findCategories(): Promise<CategoryView[]> {
    return Promise.resolve(this.categories);
  }

  categoryExists(code: string): Promise<boolean> {
    return Promise.resolve(this.categories.some((item) => item.code === code));
  }

  subcategoryBelongs(
    categoryCode: string,
    subcategoryCode: string,
  ): Promise<boolean> {
    return Promise.resolve(
      this.subcategories.some(
        (item) =>
          item.categoryCode === categoryCode && item.code === subcategoryCode,
      ),
    );
  }

  findSubcategories(categoryCode: string): Promise<SubcategoryView[]> {
    this.requested.push(categoryCode);
    return Promise.resolve(
      this.subcategories.filter((item) => item.categoryCode === categoryCode),
    );
  }

  findSubcategoriesByCode(
    codes: readonly string[],
  ): Promise<SubcategoryView[]> {
    return Promise.resolve(
      this.subcategories.filter((item) => codes.includes(item.code)),
    );
  }

  insertMissing(
    categories: readonly string[],
    subcategories: readonly SubcategoryView[],
  ): Promise<void> {
    for (const code of categories) {
      if (!this.categories.some((item) => item.code === code)) {
        this.categories.push({ code });
      }
    }
    for (const subcategory of subcategories) {
      if (!this.subcategories.some((item) => item.code === subcategory.code)) {
        this.subcategories.push(subcategory);
      }
    }
    return Promise.resolve();
  }
}

describe('CatalogService', () => {
  let catalog: InMemoryCatalog;
  let service: CatalogService;

  beforeEach(() => {
    catalog = new InMemoryCatalog(
      [{ code: 'BEB' }, { code: 'LAC' }],
      [
        { code: 'BEB-ENE', categoryCode: 'BEB' },
        { code: 'LAC-LEC', categoryCode: 'LAC' },
      ],
    );
    service = new CatalogService(catalog);
  });

  it('lists the categories', async () => {
    await expect(service.listCategories()).resolves.toEqual([
      { code: 'BEB' },
      { code: 'LAC' },
    ]);
  });

  it('lists only the subcategories of the requested category, normalizing its code', async () => {
    await expect(service.listSubcategories(' lac ')).resolves.toEqual([
      { code: 'LAC-LEC', categoryCode: 'LAC' },
    ]);
    expect(catalog.requested).toEqual(['LAC']);
  });

  it.each([
    ['LAC', 'LAC-LEC', true],
    [' lac ', 'lac-lec', true],
    ['BEB', 'LAC-LEC', false],
    ['XYZ', 'XYZ-ABC', false],
  ])(
    'answers whether %p contains %p → %p',
    async (category, subcategory, expected) => {
      await expect(
        service.subcategoryBelongs(category, subcategory),
      ).resolves.toBe(expected);
    },
  );

  it('answers NO_ENCONTRADO for an unknown category', async () => {
    await expect(service.listSubcategories('XYZ')).rejects.toMatchObject({
      body: { code: 'NO_ENCONTRADO' },
    });
    await expect(service.listSubcategories('XYZ')).rejects.toBeInstanceOf(
      AppException,
    );
    expect(catalog.requested).toEqual([]);
  });
});

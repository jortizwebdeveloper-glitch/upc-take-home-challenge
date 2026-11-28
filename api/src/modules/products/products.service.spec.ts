import { AppException } from '../../core/errors/app.exception';
import { type CatalogService } from '../catalog/catalog.service';
import {
  type NewProduct,
  type ProductChanges,
  type ProductReference,
  ProductsRepository,
} from './domain/products.repository';
import { type Product } from './product.entity';
import { type ProductInput, ProductsService } from './products.service';

class InMemoryProducts extends ProductsRepository {
  readonly rows: Product[] = [];

  findActive(): Promise<Product[]> {
    return Promise.resolve(this.rows.filter((row) => row.deletedAt === null));
  }

  findActiveById(id: number): Promise<Product | null> {
    return Promise.resolve(
      this.rows.find((row) => row.id === id && row.deletedAt === null) ?? null,
    );
  }

  activeUpcExists(upcCode: string, exceptId?: number): Promise<boolean> {
    return Promise.resolve(
      this.rows.some(
        (row) =>
          row.upcCode === upcCode &&
          row.deletedAt === null &&
          row.id !== exceptId,
      ),
    );
  }

  create(product: NewProduct): Promise<Product> {
    const row = {
      id: this.rows.length + 1,
      ...product,
      deletedAt: null,
      deletedBy: null,
    } as Product;
    this.rows.push(row);
    return Promise.resolve(row);
  }

  async update(id: number, changes: ProductChanges): Promise<Product | null> {
    const row = await this.findActiveById(id);
    if (row) {
      Object.assign(row, changes);
    }
    return row;
  }

  async softDelete(
    id: number,
    deletedBy: string,
    deletedAt: Date,
  ): Promise<boolean> {
    const row = await this.findActiveById(id);
    if (row) {
      Object.assign(row, { deletedAt, deletedBy });
    }
    return row !== null;
  }

  references: ProductReference[] = [];

  findReferencesByUpc(): Promise<ProductReference[]> {
    return Promise.resolve(this.references);
  }

  insertMany(products: readonly NewProduct[]): Promise<ProductReference[]> {
    return Promise.all(
      products.map(async (product) => {
        const { id, upcCode } = await this.create(product);
        return { id, upcCode, deleted: false };
      }),
    );
  }
}

const catalog = {
  subcategoryBelongs: (category: string, subcategory: string) =>
    Promise.resolve(category === 'LAC' && subcategory === 'LAC-LEC'),
} as unknown as CatalogService;

const MILK: ProductInput = {
  upcCode: '010433218194',
  upcDescription: '  Leche Entera 1L ',
  categoryCode: 'lac',
  subcategoryCode: 'lac-lec',
};

async function errorOf(action: Promise<unknown>): Promise<AppException> {
  try {
    await action;
  } catch (error) {
    if (error instanceof AppException) {
      return error;
    }
    throw error;
  }
  throw new Error('Expected an AppException');
}

describe('ProductsService', () => {
  let repository: InMemoryProducts;
  let service: ProductsService;

  beforeEach(() => {
    repository = new InMemoryProducts();
    service = new ProductsService(repository, catalog);
  });

  it('creates a product with normalized data and audit fixed by the server', async () => {
    const before = Date.now();

    const product = await service.create(MILK, 'admin@prueba.local');

    expect(product).toMatchObject({
      id: 1,
      upcCode: '010433218194',
      upcDescription: 'Leche Entera 1L',
      categoryCode: 'LAC',
      subcategoryCode: 'LAC-LEC',
      addedBy: 'admin@prueba.local',
      modifiedBy: 'admin@prueba.local',
    });
    expect(product.dateAdded).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/);
    expect(product.updatedDate).toBe(product.dateAdded);
    expect(Date.parse(product.dateAdded)).toBeGreaterThanOrEqual(
      Math.floor(before / 1000) * 1000,
    );
    expect(repository.rows[0]?.sourceId).toBeNull();
  });

  it('collects every field error before writing', async () => {
    const error = await errorOf(
      service.create(
        {
          upcCode: '600133890832',
          upcDescription: '   ',
          categoryCode: 'BEB',
          subcategoryCode: 'LAC-LEC',
        },
        'admin@prueba.local',
      ),
    );

    expect(error.body.code).toBe('VALIDACION');
    expect(error.body.errors?.map((item) => [item.field, item.code])).toEqual([
      ['upcCode', 'UPC_DIGITO_VERIFICADOR'],
      ['upcDescription', 'CAMPO_OBLIGATORIO'],
      ['subcategoryCode', 'SUBCATEGORIA_NO_PERTENECE'],
    ]);
    expect(repository.rows).toEqual([]);
  });

  it('rejects a UPC that is already active with UPC_DUPLICADO', async () => {
    await service.create(MILK, 'admin@prueba.local');

    const error = await errorOf(service.create(MILK, 'admin@prueba.local'));

    expect(error.body).toMatchObject({
      statusCode: 409,
      code: 'UPC_DUPLICADO',
      errors: [{ field: 'upcCode', code: 'UPC_DUPLICADO' }],
    });
  });

  it('lets a deleted product UPC be registered again', async () => {
    await service.create(MILK, 'admin@prueba.local');
    await service.remove(1, 'admin@prueba.local');

    await expect(
      service.create(MILK, 'admin@prueba.local'),
    ).resolves.toMatchObject({ id: 2 });
  });

  it('updates keeping the creation audit and setting the modification audit', async () => {
    await service.create(MILK, 'admin@prueba.local');
    const created = repository.rows[0];
    if (created) {
      created.dateAdded = new Date('2026-01-01T00:00:00Z');
      created.addedBy = 'dhernandez';
    }

    const updated = await service.update(
      1,
      { ...MILK, upcDescription: 'Leche Entera 1 Litro' },
      'otro.admin@prueba.local',
    );

    expect(updated).toMatchObject({
      upcDescription: 'Leche Entera 1 Litro',
      dateAdded: '2026-01-01T00:00:00Z',
      addedBy: 'dhernandez',
      modifiedBy: 'otro.admin@prueba.local',
    });
    expect(Date.parse(updated.updatedDate)).toBeGreaterThan(
      Date.parse(updated.dateAdded),
    );
  });

  it('lets an update keep its own UPC', async () => {
    await service.create(MILK, 'admin@prueba.local');

    await expect(
      service.update(1, MILK, 'admin@prueba.local'),
    ).resolves.toMatchObject({ id: 1 });
  });

  it('soft deletes with who and when, and hides the product afterwards', async () => {
    await service.create(MILK, 'admin@prueba.local');

    await service.remove(1, 'admin@prueba.local');

    expect(repository.rows[0]).toMatchObject({
      deletedBy: 'admin@prueba.local',
    });
    expect(repository.rows[0]?.deletedAt).toBeInstanceOf(Date);
    await expect(service.list()).resolves.toEqual([]);
    expect((await errorOf(service.get(1))).body.code).toBe('NO_ENCONTRADO');
  });

  it.each([
    ['get', (s: ProductsService) => s.get(99)],
    ['update', (s: ProductsService) => s.update(99, MILK, 'admin')],
    ['remove', (s: ProductsService) => s.remove(99, 'admin')],
  ])(
    'answers NO_ENCONTRADO on %s of an unknown product',
    async (_name, act) => {
      expect((await errorOf(act(service))).body.code).toBe('NO_ENCONTRADO');
    },
  );

  it('prefers the active product, then the newest deleted one, for each UPC', async () => {
    repository.references = [
      { id: 7, upcCode: '010433218194', deleted: false },
      { id: 9, upcCode: '010433218194', deleted: true },
      { id: 3, upcCode: '036000291452', deleted: true },
      { id: 5, upcCode: '036000291452', deleted: true },
    ];

    await expect(
      service.idsByUpcIncludingDeleted(['010433218194', '036000291452']),
    ).resolves.toEqual(
      new Map([
        ['010433218194', 7],
        ['036000291452', 5],
      ]),
    );
  });
});

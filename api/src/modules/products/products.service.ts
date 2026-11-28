import { Injectable } from '@nestjs/common';
import { AppException } from '../../core/errors/app.exception';
import { type FieldError } from '../../core/errors/error-catalog';
import { CatalogService } from '../catalog/catalog.service';
import { normalizeCatalogCode } from '../catalog/domain/catalog-code.rules';
import {
  type NewProduct,
  type ProductData,
  ProductsRepository,
} from './domain/products.repository';
import { validateUpc } from './domain/upc.rules';
import { toProductView, type ProductView } from './product.view';

export type ProductInput = ProductData;

const DUPLICATE_UPC: FieldError = {
  field: 'upcCode',
  code: 'UPC_DUPLICADO',
  message: 'Ya existe un producto vigente con ese código UPC.',
};

function serverNow(): Date {
  return new Date(Math.floor(Date.now() / 1000) * 1000);
}

@Injectable()
export class ProductsService {
  constructor(
    private readonly products: ProductsRepository,
    private readonly catalog: CatalogService,
  ) {}

  async list(): Promise<ProductView[]> {
    return (await this.products.findActive()).map(toProductView);
  }

  async get(id: number): Promise<ProductView> {
    const product = await this.products.findActiveById(id);
    if (!product) {
      throw new AppException('NO_ENCONTRADO');
    }
    return toProductView(product);
  }

  async create(input: ProductInput, username: string): Promise<ProductView> {
    const data = await this.validated(input);
    await this.assertUpcAvailable(data.upcCode);

    const now = serverNow();
    const product = await this.products.create({
      ...data,
      dateAdded: now,
      addedBy: username,
      updatedDate: now,
      modifiedBy: username,
      sourceId: null,
    });

    return toProductView(product);
  }

  async update(
    id: number,
    input: ProductInput,
    username: string,
  ): Promise<ProductView> {
    const current = await this.products.findActiveById(id);
    if (!current) {
      throw new AppException('NO_ENCONTRADO');
    }

    const data = await this.validated(input);
    await this.assertUpcAvailable(data.upcCode, id);

    const now = serverNow();
    const product = await this.products.update(id, {
      ...data,
      updatedDate: now < current.dateAdded ? current.dateAdded : now,
      modifiedBy: username,
    });
    if (!product) {
      throw new AppException('NO_ENCONTRADO');
    }

    return toProductView(product);
  }

  async remove(id: number, username: string): Promise<void> {
    const deleted = await this.products.softDelete(id, username, serverNow());
    if (!deleted) {
      throw new AppException('NO_ENCONTRADO');
    }
  }

  async idsByUpcIncludingDeleted(
    upcCodes: readonly string[],
  ): Promise<Map<string, number>> {
    const found = await this.products.findReferencesByUpc(upcCodes);
    const preferred = [...found].sort(
      (a, b) => Number(b.deleted) - Number(a.deleted) || a.id - b.id,
    );
    return new Map(preferred.map(({ upcCode, id }) => [upcCode, id]));
  }

  async importProducts(
    products: readonly NewProduct[],
  ): Promise<Map<string, number>> {
    const inserted = await this.products.insertMany(products);
    return new Map(inserted.map(({ upcCode, id }) => [upcCode, id]));
  }

  private async validated(input: ProductInput): Promise<ProductData> {
    const data: ProductData = {
      upcCode: input.upcCode,
      upcDescription: input.upcDescription.trim(),
      categoryCode: normalizeCatalogCode(input.categoryCode),
      subcategoryCode: normalizeCatalogCode(input.subcategoryCode),
    };
    const errors: FieldError[] = [];

    const upcProblem = validateUpc(data.upcCode);
    if (upcProblem) {
      errors.push({
        field: 'upcCode',
        code: upcProblem.code,
        message: upcProblem.message,
      });
    }

    if (data.upcDescription.length === 0) {
      errors.push({
        field: 'upcDescription',
        code: 'CAMPO_OBLIGATORIO',
        message: 'La descripción es obligatoria.',
      });
    }

    const belongs = await this.catalog.subcategoryBelongs(
      data.categoryCode,
      data.subcategoryCode,
    );
    if (!belongs) {
      errors.push({
        field: 'subcategoryCode',
        code: 'SUBCATEGORIA_NO_PERTENECE',
        message: 'La subcategoría no existe o no pertenece a la categoría.',
      });
    }

    if (errors.length > 0) {
      throw new AppException('VALIDACION', errors);
    }

    return data;
  }

  private async assertUpcAvailable(
    upcCode: string,
    exceptId?: number,
  ): Promise<void> {
    if (await this.products.activeUpcExists(upcCode, exceptId)) {
      throw new AppException('UPC_DUPLICADO', [DUPLICATE_UPC]);
    }
  }
}

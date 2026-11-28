import type { Product } from '../product.entity';

export interface ProductData {
  readonly upcCode: string;
  readonly upcDescription: string;
  readonly categoryCode: string;
  readonly subcategoryCode: string;
}

export interface NewProduct extends ProductData {
  readonly dateAdded: Date;
  readonly addedBy: string;
  readonly updatedDate: Date;
  readonly modifiedBy: string;
  readonly sourceId: number | null;
}

export interface ProductChanges extends ProductData {
  readonly updatedDate: Date;
  readonly modifiedBy: string;
}

export interface ProductReference {
  readonly id: number;
  readonly upcCode: string;
  readonly deleted: boolean;
}

export abstract class ProductsRepository {
  abstract findActive(): Promise<Product[]>;

  abstract findActiveById(id: number): Promise<Product | null>;

  abstract activeUpcExists(
    upcCode: string,
    exceptId?: number,
  ): Promise<boolean>;

  abstract create(product: NewProduct): Promise<Product>;

  abstract update(id: number, changes: ProductChanges): Promise<Product | null>;

  abstract softDelete(
    id: number,
    deletedBy: string,
    deletedAt: Date,
  ): Promise<boolean>;

  abstract findReferencesByUpc(
    upcCodes: readonly string[],
  ): Promise<ProductReference[]>;

  abstract insertMany(
    products: readonly NewProduct[],
  ): Promise<ProductReference[]>;
}

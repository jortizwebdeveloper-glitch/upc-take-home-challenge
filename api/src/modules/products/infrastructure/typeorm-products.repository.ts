import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, Not, Repository } from 'typeorm';
import {
  type NewProduct,
  type ProductChanges,
  type ProductReference,
  ProductsRepository,
} from '../domain/products.repository';
import { Product } from '../product.entity';
import { inTransaction } from '../../../core/database/typeorm-transaction-runner';

@Injectable()
export class TypeOrmProductsRepository extends ProductsRepository {
  constructor(
    @InjectRepository(Product) private readonly products: Repository<Product>,
  ) {
    super();
  }

  private get productsStore(): Repository<Product> {
    return inTransaction(this.products);
  }

  findActive(): Promise<Product[]> {
    return this.productsStore.find({
      order: { upcDescription: 'ASC', id: 'ASC' },
    });
  }

  findActiveById(id: number): Promise<Product | null> {
    return this.productsStore.findOneBy({ id });
  }

  activeUpcExists(upcCode: string, exceptId?: number): Promise<boolean> {
    return this.productsStore.existsBy(
      exceptId === undefined ? { upcCode } : { upcCode, id: Not(exceptId) },
    );
  }

  async create(product: NewProduct): Promise<Product> {
    const result = await this.productsStore.insert(product);
    const [identifier] = result.identifiers as { id: number }[];

    return this.productsStore.findOneByOrFail({ id: identifier?.id });
  }

  async update(id: number, changes: ProductChanges): Promise<Product | null> {
    const result = await this.productsStore.update(
      { id, deletedAt: IsNull() },
      changes,
    );

    return result.affected === 1 ? this.findActiveById(id) : null;
  }

  async softDelete(
    id: number,
    deletedBy: string,
    deletedAt: Date,
  ): Promise<boolean> {
    const result = await this.productsStore.update(
      { id, deletedAt: IsNull() },
      { deletedAt, deletedBy },
    );

    return result.affected === 1;
  }

  async findReferencesByUpc(
    upcCodes: readonly string[],
  ): Promise<ProductReference[]> {
    if (upcCodes.length === 0) {
      return [];
    }

    const found = await this.productsStore.find({
      select: { id: true, upcCode: true, deletedAt: true },
      where: { upcCode: In([...upcCodes]) },
      withDeleted: true,
    });

    return found.map(({ id, upcCode, deletedAt }) => ({
      id,
      upcCode,
      deleted: deletedAt !== null,
    }));
  }

  async insertMany(
    products: readonly NewProduct[],
  ): Promise<ProductReference[]> {
    if (products.length === 0) {
      return [];
    }

    await this.productsStore.insert([...products]);
    const inserted = await this.productsStore.find({
      select: { id: true, upcCode: true },
      where: { upcCode: In(products.map(({ upcCode }) => upcCode)) },
    });

    return inserted.map(({ id, upcCode }) => ({ id, upcCode, deleted: false }));
  }
}

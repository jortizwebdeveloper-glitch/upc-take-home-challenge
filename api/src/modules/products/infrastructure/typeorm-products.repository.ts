import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Not, Repository } from 'typeorm';
import {
  type NewProduct,
  type ProductChanges,
  ProductsRepository,
} from '../domain/products.repository';
import { Product } from '../product.entity';

@Injectable()
export class TypeOrmProductsRepository extends ProductsRepository {
  constructor(
    @InjectRepository(Product) private readonly products: Repository<Product>,
  ) {
    super();
  }

  findActive(): Promise<Product[]> {
    return this.products.find({
      order: { upcDescription: 'ASC', id: 'ASC' },
    });
  }

  findActiveById(id: number): Promise<Product | null> {
    return this.products.findOneBy({ id });
  }

  activeUpcExists(upcCode: string, exceptId?: number): Promise<boolean> {
    return this.products.existsBy(
      exceptId === undefined ? { upcCode } : { upcCode, id: Not(exceptId) },
    );
  }

  async create(product: NewProduct): Promise<Product> {
    const result = await this.products.insert(product);
    const [identifier] = result.identifiers as { id: number }[];

    return this.products.findOneByOrFail({ id: identifier?.id });
  }

  async update(id: number, changes: ProductChanges): Promise<Product | null> {
    const result = await this.products.update(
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
    const result = await this.products.update(
      { id, deletedAt: IsNull() },
      { deletedAt, deletedBy },
    );

    return result.affected === 1;
  }
}

import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CatalogModule } from '../catalog/catalog.module';
import { ProductsRepository } from './domain/products.repository';
import { TypeOrmProductsRepository } from './infrastructure/typeorm-products.repository';
import { Product } from './product.entity';
import { ProductsController } from './products.controller';
import { ProductsService } from './products.service';

@Module({
  imports: [TypeOrmModule.forFeature([Product]), CatalogModule],
  controllers: [ProductsController],
  providers: [
    ProductsService,
    { provide: ProductsRepository, useClass: TypeOrmProductsRepository },
  ],
  exports: [ProductsService],
})
export class ProductsModule {}

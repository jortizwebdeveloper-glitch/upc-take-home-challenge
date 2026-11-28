import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CatalogController } from './catalog.controller';
import { CatalogService } from './catalog.service';
import { Category } from './category.entity';
import { CatalogRepository } from './domain/catalog.repository';
import { TypeOrmCatalogRepository } from './infrastructure/typeorm-catalog.repository';
import { Subcategory } from './subcategory.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Category, Subcategory])],
  controllers: [CatalogController],
  providers: [
    CatalogService,
    { provide: CatalogRepository, useClass: TypeOrmCatalogRepository },
  ],
  exports: [CatalogService],
})
export class CatalogModule {}

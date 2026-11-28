import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CatalogModule } from '../catalog/catalog.module';
import { ProductsModule } from '../products/products.module';
import { UsersModule } from '../users/users.module';
import { CsvSource } from './domain/csv-source';
import { ImportRunsRepository } from './domain/import-runs.repository';
import { ImportRowRecord } from './import-row.entity';
import { ImportRun } from './import-run.entity';
import { ImportService } from './import.service';
import { CsvParseSource } from './infrastructure/csv-parse.source';
import { TypeOrmImportRunsRepository } from './infrastructure/typeorm-import-runs.repository';

@Module({
  imports: [
    TypeOrmModule.forFeature([ImportRun, ImportRowRecord]),
    CatalogModule,
    ProductsModule,
    UsersModule,
  ],
  providers: [
    ImportService,
    { provide: CsvSource, useClass: CsvParseSource },
    { provide: ImportRunsRepository, useClass: TypeOrmImportRunsRepository },
  ],
  exports: [ImportService],
})
export class ImportModule {}

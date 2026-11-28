import { Module } from '@nestjs/common';
import { AppConfigModule } from './core/config/app-config';
import { DatabaseModule } from './core/database/database.module';
import { AuthModule } from './modules/auth/auth.module';
import { CatalogModule } from './modules/catalog/catalog.module';
import { HealthModule } from './modules/health/health.module';
import { ProductsModule } from './modules/products/products.module';
import { UsersModule } from './modules/users/users.module';

@Module({
  imports: [
    AppConfigModule,
    DatabaseModule,
    AuthModule,
    CatalogModule,
    HealthModule,
    ProductsModule,
    UsersModule,
  ],
})
export class AppModule {}

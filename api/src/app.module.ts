import { Module } from '@nestjs/common';
import { AppConfigModule } from './core/config/app-config';
import { DatabaseModule } from './core/database/database.module';
import { HealthModule } from './modules/health/health.module';
import { UsersModule } from './modules/users/users.module';

@Module({
  imports: [AppConfigModule, DatabaseModule, HealthModule, UsersModule],
})
export class AppModule {}

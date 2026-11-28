import { Module } from '@nestjs/common';
import { AppConfigModule } from '../core/config/app-config';
import { DatabaseModule } from '../core/database/database.module';
import { AuthModule } from '../modules/auth/auth.module';
import { ImportModule } from '../modules/import/import.module';
import { UsersModule } from '../modules/users/users.module';

@Module({
  imports: [
    AppConfigModule,
    DatabaseModule,
    UsersModule,
    AuthModule,
    ImportModule,
  ],
})
export class CliModule {}

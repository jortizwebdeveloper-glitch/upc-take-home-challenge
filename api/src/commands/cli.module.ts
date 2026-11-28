import { Module } from '@nestjs/common';
import { AppConfigModule } from '../core/config/app-config';
import { DatabaseModule } from '../core/database/database.module';
import { UsersModule } from '../modules/users/users.module';

@Module({
  imports: [AppConfigModule, DatabaseModule, UsersModule],
})
export class CliModule {}

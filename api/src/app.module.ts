import { Module } from '@nestjs/common';
import { AppConfigModule } from './core/config/app-config';
import { DatabaseModule } from './core/database/database.module';

@Module({
  imports: [AppConfigModule, DatabaseModule],
})
export class AppModule {}

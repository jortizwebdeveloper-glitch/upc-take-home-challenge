import { Module } from '@nestjs/common';
import { AppConfigModule } from './core/config/app-config';

@Module({
  imports: [AppConfigModule],
})
export class AppModule {}

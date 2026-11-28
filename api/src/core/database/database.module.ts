import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { type TypedConfigService } from '../config/app-config';
import { baseDataSourceOptions } from './database.options';
import { TransactionRunner } from './transaction-runner';
import { TypeOrmTransactionRunner } from './typeorm-transaction-runner';

@Global()
@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: TypedConfigService) => ({
        ...baseDataSourceOptions(config.get('DATABASE_URL', { infer: true })),
        autoLoadEntities: true,
      }),
    }),
  ],
  providers: [
    { provide: TransactionRunner, useClass: TypeOrmTransactionRunner },
  ],
  exports: [TransactionRunner],
})
export class DatabaseModule {}

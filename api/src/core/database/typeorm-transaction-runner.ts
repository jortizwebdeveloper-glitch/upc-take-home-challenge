import { AsyncLocalStorage } from 'node:async_hooks';
import { Injectable } from '@nestjs/common';
import {
  DataSource,
  type EntityManager,
  type ObjectLiteral,
  type Repository,
} from 'typeorm';
import { TransactionRunner } from './transaction-runner';

const currentManager = new AsyncLocalStorage<EntityManager>();

export function inTransaction<Entity extends ObjectLiteral>(
  repository: Repository<Entity>,
): Repository<Entity> {
  const manager = currentManager.getStore();
  return manager ? manager.getRepository(repository.target) : repository;
}

@Injectable()
export class TypeOrmTransactionRunner extends TransactionRunner {
  constructor(private readonly dataSource: DataSource) {
    super();
  }

  run<T>(work: () => Promise<T>): Promise<T> {
    if (currentManager.getStore()) {
      return work();
    }

    return this.dataSource.transaction((manager) =>
      currentManager.run(manager, work),
    );
  }
}

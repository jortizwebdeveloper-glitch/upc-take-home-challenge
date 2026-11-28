import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { type UserToInsert, UsersRepository } from '../domain/users.repository';
import { User } from '../user.entity';
import { inTransaction } from '../../../core/database/typeorm-transaction-runner';

@Injectable()
export class TypeOrmUsersRepository extends UsersRepository {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {
    super();
  }

  private get usersStore(): Repository<User> {
    return inTransaction(this.users);
  }

  findById(id: number): Promise<User | null> {
    return this.usersStore.findOneBy({ id });
  }

  findByUsername(username: string): Promise<User | null> {
    return this.usersStore.findOneBy({ username });
  }

  async insertIfMissing(user: UserToInsert): Promise<boolean> {
    const result = await this.usersStore
      .createQueryBuilder()
      .insert()
      .values(user)
      .orIgnore()
      .returning(['id'])
      .execute();
    const insertedRows = result.raw as unknown[];

    return insertedRows.length > 0;
  }

  async updatePasswordHash(id: number, passwordHash: string): Promise<void> {
    await this.usersStore.update({ id }, { passwordHash });
  }
}

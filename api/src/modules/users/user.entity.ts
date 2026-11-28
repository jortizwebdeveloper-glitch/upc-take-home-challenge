import { Check, Column, Entity, PrimaryGeneratedColumn, Unique } from 'typeorm';
import { type UserRole } from './domain/user-role';

@Entity({ name: 'users' })
@Unique('uq_users_username', ['username'])
@Check(
  'ck_users_username_normalized',
  `"username" = lower(btrim("username")) AND "username" <> ''`,
)
@Check('ck_users_role', `"role" IN ('admin', 'manager')`)
export class User {
  @PrimaryGeneratedColumn('identity', {
    name: 'id',
    generatedIdentity: 'ALWAYS',
    primaryKeyConstraintName: 'pk_users',
  })
  readonly id!: number;

  @Column({ name: 'username', type: 'varchar', length: 254 })
  username!: string;

  @Column({ name: 'password_hash', type: 'varchar', length: 60 })
  passwordHash!: string;

  @Column({ name: 'role', type: 'varchar', length: 16 })
  role!: UserRole;
}

import type { User } from '../user.entity';
import type { UserRole } from './user-role';

export interface UserToInsert {
  readonly username: string;
  readonly passwordHash: string;
  readonly role: UserRole;
}

export abstract class UsersRepository {
  abstract findById(id: number): Promise<User | null>;

  abstract findByUsername(username: string): Promise<User | null>;

  abstract insertIfMissing(user: UserToInsert): Promise<boolean>;

  abstract updatePasswordHash(id: number, passwordHash: string): Promise<void>;
}

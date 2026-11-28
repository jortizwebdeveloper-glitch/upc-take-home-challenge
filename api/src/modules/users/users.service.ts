import { Injectable } from '@nestjs/common';
import { AppException } from '../../core/errors/app.exception';
import { PasswordHasher } from './domain/password-hasher';
import { validateNewPassword } from './domain/password.rules';
import { type UserRole } from './domain/user-role';
import { normalizeUsername } from './domain/username.rules';
import { UsersRepository } from './domain/users.repository';
import { type User } from './user.entity';

export interface NewUser {
  readonly username: string;
  readonly password: string;
  readonly role: UserRole;
}

export type EnsureUserResult = 'created' | 'existing';

@Injectable()
export class UsersService {
  constructor(
    private readonly users: UsersRepository,
    private readonly hasher: PasswordHasher,
  ) {}

  findById(id: number): Promise<User | null> {
    return this.users.findById(id);
  }

  findByUsername(raw: string): Promise<User | null> {
    return this.users.findByUsername(normalizeUsername(raw));
  }

  async ensureUser({
    username,
    password,
    role,
  }: NewUser): Promise<EnsureUserResult> {
    this.assertValidPassword(password);

    const inserted = await this.users.insertIfMissing({
      username: normalizeUsername(username),
      passwordHash: await this.hasher.hash(password),
      role,
    });

    return inserted ? 'created' : 'existing';
  }

  async resetPassword(username: string, password: string): Promise<void> {
    this.assertValidPassword(password);

    const user = await this.findByUsername(username);
    if (!user) {
      throw new AppException('NO_ENCONTRADO');
    }

    await this.users.updatePasswordHash(
      user.id,
      await this.hasher.hash(password),
    );
  }

  private assertValidPassword(password: string): void {
    const problems = validateNewPassword(password);
    if (problems.length > 0) {
      throw new AppException('VALIDACION', problems);
    }
  }
}

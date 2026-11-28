import type { UserRole } from '../../users/domain/user-role';

export interface SessionUser {
  readonly id: number;
  readonly username: string;
  readonly role: UserRole;
}

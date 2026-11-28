import type { SessionUser } from './session-user';

export abstract class AccessTokens {
  abstract readonly lifetimeSeconds: number;

  abstract sign(user: SessionUser): Promise<string>;

  abstract verify(token: string): Promise<SessionUser | null>;
}

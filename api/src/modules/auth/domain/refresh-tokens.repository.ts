export interface StoredRefreshToken {
  readonly id: number;
  readonly userId: number;
  readonly expiresAt: Date;
  readonly revokedAt: Date | null;
}

export interface NewRefreshToken {
  readonly userId: number;
  readonly tokenHash: string;
  readonly expiresAt: Date;
}

export abstract class RefreshTokensRepository {
  abstract create(token: NewRefreshToken): Promise<void>;

  abstract findByHash(tokenHash: string): Promise<StoredRefreshToken | null>;

  abstract rotate(currentId: number, next: NewRefreshToken): Promise<boolean>;

  abstract revokeByHash(tokenHash: string): Promise<void>;

  abstract revokeAllForUser(userId: number): Promise<void>;
}

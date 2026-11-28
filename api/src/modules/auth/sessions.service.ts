import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { type TypedConfigService } from '../../core/config/app-config';
import { AppException } from '../../core/errors/app.exception';
import { generateToken, sha256 } from '../../shared/crypto/crypto';
import { UsersService } from '../users/users.service';
import { AccessTokens } from './domain/access-tokens';
import {
  isExpired,
  isWellFormedRefreshToken,
  refreshExpiry,
} from './domain/refresh-token.rules';
import {
  type NewRefreshToken,
  RefreshTokensRepository,
} from './domain/refresh-tokens.repository';
import { type SessionUser } from './domain/session-user';

export interface IssuedSession {
  readonly accessToken: string;
  readonly tokenType: 'Bearer';
  readonly expiresIn: number;
  readonly refreshToken: string;
  readonly refreshExpiresAt: Date;
}

interface PendingRefreshToken {
  readonly raw: string;
  readonly record: NewRefreshToken;
}

@Injectable()
export class SessionsService {
  private readonly refreshLifetimeDays: number;

  constructor(
    private readonly users: UsersService,
    private readonly accessTokens: AccessTokens,
    private readonly refreshTokens: RefreshTokensRepository,
    @Inject(ConfigService) config: TypedConfigService,
  ) {
    this.refreshLifetimeDays = config.get('REFRESH_TOKEN_TTL_DAYS', {
      infer: true,
    });
  }

  async start(user: SessionUser): Promise<IssuedSession> {
    const pending = this.newRefreshToken(user.id);
    await this.refreshTokens.create(pending.record);
    return this.issue(user, pending);
  }

  async refresh(raw: unknown): Promise<IssuedSession> {
    if (!isWellFormedRefreshToken(raw)) {
      throw new AppException('NO_AUTENTICADO');
    }

    const stored = await this.refreshTokens.findByHash(sha256(raw));
    if (!stored) {
      throw new AppException('NO_AUTENTICADO');
    }
    if (stored.revokedAt !== null) {
      await this.refreshTokens.revokeAllForUser(stored.userId);
      throw new AppException('NO_AUTENTICADO');
    }
    if (isExpired(stored.expiresAt, new Date())) {
      throw new AppException('NO_AUTENTICADO');
    }

    const user = await this.users.findById(stored.userId);
    if (!user) {
      throw new AppException('NO_AUTENTICADO');
    }

    const pending = this.newRefreshToken(user.id);
    const rotated = await this.refreshTokens.rotate(stored.id, pending.record);
    if (!rotated) {
      await this.refreshTokens.revokeAllForUser(stored.userId);
      throw new AppException('NO_AUTENTICADO');
    }

    return this.issue(
      { id: user.id, username: user.username, role: user.role },
      pending,
    );
  }

  async end(raw: unknown): Promise<void> {
    if (isWellFormedRefreshToken(raw)) {
      await this.refreshTokens.revokeByHash(sha256(raw));
    }
  }

  revokeAllForUser(userId: number): Promise<void> {
    return this.refreshTokens.revokeAllForUser(userId);
  }

  private newRefreshToken(userId: number): PendingRefreshToken {
    const raw = generateToken();
    return {
      raw,
      record: {
        userId,
        tokenHash: sha256(raw),
        expiresAt: refreshExpiry(new Date(), this.refreshLifetimeDays),
      },
    };
  }

  private async issue(
    user: SessionUser,
    pending: PendingRefreshToken,
  ): Promise<IssuedSession> {
    return {
      accessToken: await this.accessTokens.sign(user),
      tokenType: 'Bearer',
      expiresIn: this.accessTokens.lifetimeSeconds,
      refreshToken: pending.raw,
      refreshExpiresAt: pending.record.expiresAt,
    };
  }
}

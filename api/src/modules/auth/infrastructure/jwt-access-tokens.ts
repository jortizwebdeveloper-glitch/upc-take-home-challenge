import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { type TypedConfigService } from '../../../core/config/app-config';
import { isUserRole } from '../../users/domain/user-role';
import { AccessTokens } from '../domain/access-tokens';
import { type SessionUser } from '../domain/session-user';

const ALGORITHM = 'HS256';

interface AccessTokenClaims {
  readonly sub: string;
  readonly username: string;
  readonly role: string;
}

function toSessionUser(claims: unknown): SessionUser | null {
  if (typeof claims !== 'object' || claims === null) {
    return null;
  }

  const { sub, username, role } = claims as Partial<AccessTokenClaims>;
  const id =
    typeof sub === 'string' && /^[1-9]\d*$/.test(sub) ? Number(sub) : 0;

  if (!Number.isSafeInteger(id) || id <= 0) {
    return null;
  }
  if (typeof username !== 'string' || username.length === 0) {
    return null;
  }
  if (!isUserRole(role)) {
    return null;
  }

  return { id, username, role };
}

@Injectable()
export class JwtAccessTokens extends AccessTokens {
  readonly lifetimeSeconds: number;
  private readonly secret: string;

  constructor(
    private readonly jwt: JwtService,
    @Inject(ConfigService) config: TypedConfigService,
  ) {
    super();
    this.lifetimeSeconds = config.get('JWT_ACCESS_TTL_SECONDS', {
      infer: true,
    });
    this.secret = config.get('JWT_SECRET', { infer: true });
  }

  sign(user: SessionUser): Promise<string> {
    const claims: AccessTokenClaims = {
      sub: String(user.id),
      username: user.username,
      role: user.role,
    };

    return this.jwt.signAsync(claims, {
      secret: this.secret,
      algorithm: ALGORITHM,
      expiresIn: this.lifetimeSeconds,
    });
  }

  async verify(token: string): Promise<SessionUser | null> {
    try {
      const claims = await this.jwt.verifyAsync<object>(token, {
        secret: this.secret,
        algorithms: [ALGORITHM],
      });
      return toSessionUser(claims);
    } catch {
      return null;
    }
  }
}

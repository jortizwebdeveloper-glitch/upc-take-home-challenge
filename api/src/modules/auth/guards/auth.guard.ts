import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AppException } from '../../../core/errors/app.exception';
import { type AuthenticatedRequest, IS_PUBLIC } from '../decorators';
import { AccessTokens } from '../domain/access-tokens';
import { readBearerToken } from '../domain/bearer-token.rules';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly tokens: AccessTokens,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = readBearerToken(request.headers.authorization);
    const user = token ? await this.tokens.verify(token) : null;
    if (!user) {
      throw new AppException('NO_AUTENTICADO');
    }

    request.user = user;
    return true;
  }
}

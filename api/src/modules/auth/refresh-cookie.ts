import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { type CookieOptions, type Request, type Response } from 'express';
import { type TypedConfigService } from '../../core/config/app-config';

export const REFRESH_COOKIE = 'refresh_token';
const REFRESH_COOKIE_PATH = '/auth';

@Injectable()
export class RefreshCookie {
  private readonly options: CookieOptions;

  constructor(@Inject(ConfigService) config: TypedConfigService) {
    this.options = {
      httpOnly: true,
      sameSite: 'strict',
      path: REFRESH_COOKIE_PATH,
      secure: config.get('COOKIE_SECURE', { infer: true }),
    };
  }

  read(request: Request): unknown {
    const cookies = request.cookies as Record<string, unknown> | undefined;
    return cookies?.[REFRESH_COOKIE];
  }

  write(response: Response, token: string, expiresAt: Date): void {
    response.cookie(REFRESH_COOKIE, token, {
      ...this.options,
      expires: expiresAt,
    });
  }

  clear(response: Response): void {
    response.clearCookie(REFRESH_COOKIE, this.options);
  }
}

import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiCookieAuth,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { ThrottlerGuard } from '@nestjs/throttler';
import { type Request, type Response } from 'express';
import { ErrorResponseDto } from '../../core/errors/error-response.dto';
import { AuthService } from './auth.service';
import { Public } from './decorators';
import { AccessTokenResponseDto, LoginDto } from './dto/login.dto';
import { REFRESH_COOKIE, RefreshCookie } from './refresh-cookie';
import { type IssuedSession, SessionsService } from './sessions.service';

const TOO_MANY_ATTEMPTS = {
  type: ErrorResponseDto,
  description:
    'Demasiados intentos; el encabezado Retry-After dice cuántos segundos esperar.',
};

@ApiTags('auth')
@Controller('auth')
@UseGuards(ThrottlerGuard)
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly sessions: SessionsService,
    private readonly cookie: RefreshCookie,
  ) {}

  @Post('login')
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Iniciar sesión',
    description: `Devuelve el access token y deja el refresh token en la cookie httpOnly "${REFRESH_COOKIE}".`,
  })
  @ApiOkResponse({ type: AccessTokenResponseDto })
  @ApiBadRequestResponse({ type: ErrorResponseDto })
  @ApiUnauthorizedResponse({
    type: ErrorResponseDto,
    description: 'Usuario o contraseña incorrectos.',
  })
  @ApiTooManyRequestsResponse(TOO_MANY_ATTEMPTS)
  async login(
    @Body() body: LoginDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AccessTokenResponseDto> {
    const session = await this.auth.login(body.username, body.password);
    return this.respond(response, session);
  }

  @Post('refresh')
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiCookieAuth(REFRESH_COOKIE)
  @ApiOperation({
    summary: 'Renovar la sesión',
    description:
      'Rota el refresh token de la cookie y devuelve un access token nuevo. Reusar un refresh token ya usado cierra todas las sesiones del usuario.',
  })
  @ApiOkResponse({ type: AccessTokenResponseDto })
  @ApiUnauthorizedResponse({ type: ErrorResponseDto })
  @ApiTooManyRequestsResponse(TOO_MANY_ATTEMPTS)
  async refresh(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AccessTokenResponseDto> {
    try {
      const session = await this.sessions.refresh(this.cookie.read(request));
      return this.respond(response, session);
    } catch (error) {
      this.cookie.clear(response);
      throw error;
    }
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiBearerAuth()
  @ApiCookieAuth(REFRESH_COOKIE)
  @ApiOperation({ summary: 'Cerrar sesión' })
  @ApiNoContentResponse({ description: 'Sesión cerrada.' })
  @ApiUnauthorizedResponse({ type: ErrorResponseDto })
  async logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    await this.sessions.end(this.cookie.read(request));
    this.cookie.clear(response);
  }

  private respond(
    response: Response,
    session: IssuedSession,
  ): AccessTokenResponseDto {
    this.cookie.write(response, session.refreshToken, session.refreshExpiresAt);
    return {
      accessToken: session.accessToken,
      tokenType: session.tokenType,
      expiresIn: session.expiresIn,
    };
  }
}

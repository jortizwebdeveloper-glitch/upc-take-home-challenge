import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import { type TypedConfigService } from '../../core/config/app-config';
import { UsersModule } from '../users/users.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { AccessTokens } from './domain/access-tokens';
import { RefreshTokensRepository } from './domain/refresh-tokens.repository';
import { AuthGuard } from './guards/auth.guard';
import { RolesGuard } from './guards/roles.guard';
import { JwtAccessTokens } from './infrastructure/jwt-access-tokens';
import { TypeOrmRefreshTokensRepository } from './infrastructure/typeorm-refresh-tokens.repository';
import { RefreshCookie } from './refresh-cookie';
import { RefreshToken } from './refresh-token.entity';
import { SessionsService } from './sessions.service';

@Module({
  imports: [
    UsersModule,
    TypeOrmModule.forFeature([RefreshToken]),
    JwtModule.register({}),
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: TypedConfigService) => [
        {
          limit: config.get('AUTH_THROTTLE_LIMIT', { infer: true }),
          ttl: config.get('AUTH_THROTTLE_TTL_SECONDS', { infer: true }) * 1000,
        },
      ],
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    SessionsService,
    RefreshCookie,
    { provide: AccessTokens, useClass: JwtAccessTokens },
    {
      provide: RefreshTokensRepository,
      useClass: TypeOrmRefreshTokensRepository,
    },
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
  exports: [AccessTokens, SessionsService],
})
export class AuthModule {}

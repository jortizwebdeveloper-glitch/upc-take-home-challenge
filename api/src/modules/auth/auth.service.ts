import { Injectable, type OnModuleInit } from '@nestjs/common';
import { AppException } from '../../core/errors/app.exception';
import { generateToken } from '../../shared/crypto/crypto';
import { PasswordHasher } from '../users/domain/password-hasher';
import { UsersService } from '../users/users.service';
import { type IssuedSession, SessionsService } from './sessions.service';

@Injectable()
export class AuthService implements OnModuleInit {
  private dummyHash = '';

  constructor(
    private readonly users: UsersService,
    private readonly hasher: PasswordHasher,
    private readonly sessions: SessionsService,
  ) {}

  async onModuleInit(): Promise<void> {
    this.dummyHash = await this.hasher.hash(generateToken());
  }

  async login(username: string, password: string): Promise<IssuedSession> {
    const user = await this.users.findByUsername(username);
    const passwordMatches = await this.hasher.verify(
      password,
      user?.passwordHash ?? this.dummyHash,
    );

    if (!user || !passwordMatches) {
      throw new AppException('CREDENCIALES_INVALIDAS');
    }

    return this.sessions.start({
      id: user.id,
      username: user.username,
      role: user.role,
    });
  }
}

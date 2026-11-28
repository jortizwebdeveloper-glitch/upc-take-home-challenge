import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PasswordHasher } from './domain/password-hasher';
import { UsersRepository } from './domain/users.repository';
import { BcryptPasswordHasher } from './infrastructure/bcrypt-password-hasher';
import { TypeOrmUsersRepository } from './infrastructure/typeorm-users.repository';
import { User } from './user.entity';
import { UsersService } from './users.service';

@Module({
  imports: [TypeOrmModule.forFeature([User])],
  providers: [
    UsersService,
    { provide: UsersRepository, useClass: TypeOrmUsersRepository },
    { provide: PasswordHasher, useClass: BcryptPasswordHasher },
  ],
  exports: [UsersService, PasswordHasher],
})
export class UsersModule {}

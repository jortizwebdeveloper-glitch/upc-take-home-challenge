import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import {
  type NewRefreshToken,
  RefreshTokensRepository,
  type StoredRefreshToken,
} from '../domain/refresh-tokens.repository';
import { RefreshToken } from '../refresh-token.entity';

const NOW = (): string => 'now()';

@Injectable()
export class TypeOrmRefreshTokensRepository extends RefreshTokensRepository {
  constructor(
    @InjectRepository(RefreshToken)
    private readonly tokens: Repository<RefreshToken>,
  ) {
    super();
  }

  async create(token: NewRefreshToken): Promise<void> {
    await this.tokens.insert(token);
  }

  findByHash(tokenHash: string): Promise<StoredRefreshToken | null> {
    return this.tokens.findOne({
      select: { id: true, userId: true, expiresAt: true, revokedAt: true },
      where: { tokenHash },
    });
  }

  rotate(currentId: number, next: NewRefreshToken): Promise<boolean> {
    return this.tokens.manager.transaction(async (manager) => {
      const revoked = await manager
        .createQueryBuilder()
        .update(RefreshToken)
        .set({ revokedAt: NOW })
        .where({ id: currentId, revokedAt: IsNull() })
        .execute();
      if (revoked.affected !== 1) {
        return false;
      }

      const inserted = await manager
        .createQueryBuilder()
        .insert()
        .into(RefreshToken)
        .values(next)
        .returning(['id'])
        .execute();
      const [row] = inserted.raw as { id: number }[];

      await manager.update(
        RefreshToken,
        { id: currentId },
        { replacedBy: row?.id ?? null },
      );
      return true;
    });
  }

  async revokeByHash(tokenHash: string): Promise<void> {
    await this.tokens
      .createQueryBuilder()
      .update()
      .set({ revokedAt: NOW })
      .where({ tokenHash, revokedAt: IsNull() })
      .execute();
  }

  async revokeAllForUser(userId: number): Promise<void> {
    await this.tokens
      .createQueryBuilder()
      .update()
      .set({ revokedAt: NOW })
      .where({ userId, revokedAt: IsNull() })
      .execute();
  }
}

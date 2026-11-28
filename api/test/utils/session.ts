import { type INestApplication } from '@nestjs/common';
import request from 'supertest';
import { type App } from 'supertest/types';
import { type UserRole } from '../../src/modules/users/domain/user-role';
import { UsersService } from '../../src/modules/users/users.service';

export const TEST_USERS = {
  admin: { username: 'admin@prueba.local', password: 'Admin123!' },
  manager: { username: 'manager@prueba.local', password: 'Manager123!' },
} as const satisfies Record<UserRole, { username: string; password: string }>;

export async function loginAs(
  app: INestApplication<App>,
  role: UserRole,
): Promise<string> {
  const credentials = TEST_USERS[role];
  await app.get(UsersService).ensureUser({ ...credentials, role });

  const response = await request(app.getHttpServer())
    .post('/auth/login')
    .send(credentials)
    .expect(200);

  return (response.body as { accessToken: string }).accessToken;
}

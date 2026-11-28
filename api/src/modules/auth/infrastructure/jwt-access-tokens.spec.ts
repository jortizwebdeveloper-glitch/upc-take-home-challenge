import { type TypedConfigService } from '../../../core/config/app-config';
import { JwtService } from '@nestjs/jwt';
import { JwtAccessTokens } from './jwt-access-tokens';

const SECRET = 's'.repeat(48);
const ADMIN = { id: 7, username: 'admin@prueba.local', role: 'admin' } as const;

function configWith(values: Record<string, unknown>): TypedConfigService {
  return { get: (key: string) => values[key] } as unknown as TypedConfigService;
}

describe('JwtAccessTokens', () => {
  const jwt = new JwtService();
  const tokens = new JwtAccessTokens(
    jwt,
    configWith({ JWT_SECRET: SECRET, JWT_ACCESS_TTL_SECONDS: 900 }),
  );

  it('signs HS256 tokens with sub, username, role and a 15 minute expiry', async () => {
    const token = await tokens.sign(ADMIN);
    const [header] = token.split('.');
    const claims = jwt.decode<Record<string, unknown>>(token);

    expect(
      JSON.parse(Buffer.from(header ?? '', 'base64url').toString()),
    ).toMatchObject({ alg: 'HS256' });
    expect(claims).toMatchObject({
      sub: '7',
      username: ADMIN.username,
      role: 'admin',
    });
    expect(Number(claims.exp) - Number(claims.iat)).toBe(900);
  });

  it('verifies its own tokens back into the session user', async () => {
    await expect(tokens.verify(await tokens.sign(ADMIN))).resolves.toEqual(
      ADMIN,
    );
  });

  it('rejects a token signed with another secret', async () => {
    const forged = await jwt.signAsync(
      { sub: '7', username: ADMIN.username, role: 'admin' },
      { secret: 'otro'.repeat(12), algorithm: 'HS256' },
    );

    await expect(tokens.verify(forged)).resolves.toBeNull();
  });

  it('rejects a token signed with another algorithm', async () => {
    const hs512 = await jwt.signAsync(
      { sub: '7', username: ADMIN.username, role: 'admin' },
      { secret: SECRET, algorithm: 'HS512' },
    );

    await expect(tokens.verify(hs512)).resolves.toBeNull();
  });

  it('rejects an unsigned token (alg none)', async () => {
    const header = Buffer.from('{"alg":"none","typ":"JWT"}').toString(
      'base64url',
    );
    const payload = Buffer.from(
      '{"sub":"7","username":"admin@prueba.local","role":"admin"}',
    ).toString('base64url');

    await expect(tokens.verify(`${header}.${payload}.`)).resolves.toBeNull();
  });

  it('rejects an expired token', async () => {
    const expired = await jwt.signAsync(
      {
        sub: '7',
        username: ADMIN.username,
        role: 'admin',
        exp: Math.floor(Date.now() / 1000) - 10,
      },
      { secret: SECRET, algorithm: 'HS256' },
    );

    await expect(tokens.verify(expired)).resolves.toBeNull();
  });

  it.each([
    { sub: 7, username: ADMIN.username, role: 'admin' },
    { sub: '0', username: ADMIN.username, role: 'admin' },
    { sub: 'abc', username: ADMIN.username, role: 'admin' },
    { sub: '7', username: '', role: 'admin' },
    { sub: '7', username: ADMIN.username, role: 'root' },
    { sub: '7', username: ADMIN.username },
  ])('rejects the malformed claims %p', async (claims) => {
    const token = await jwt.signAsync(claims, {
      secret: SECRET,
      algorithm: 'HS256',
    });

    await expect(tokens.verify(token)).resolves.toBeNull();
  });
});

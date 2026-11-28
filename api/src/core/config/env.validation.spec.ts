import { validateEnv } from './env.validation';

const validEnv = {
  API_PORT: '3000',
  CORS_ORIGINS: 'http://localhost:3001',
  DATABASE_URL: 'postgresql://prueba:prueba123@localhost:5432/productos_upc',
  JWT_SECRET: 'x'.repeat(32),
  JWT_ACCESS_TTL_SECONDS: '900',
  AUTH_THROTTLE_LIMIT: '10',
  AUTH_THROTTLE_TTL_SECONDS: '60',
  REFRESH_TOKEN_TTL_DAYS: '7',
  COOKIE_SECURE: 'false',
  INITIAL_ADMIN_USERNAME: 'admin@prueba.local',
  INITIAL_ADMIN_PASSWORD: 'Admin123!',
  INITIAL_MANAGER_USERNAME: 'manager@prueba.local',
  INITIAL_MANAGER_PASSWORD: 'Manager123!',
};

describe('validateEnv', () => {
  it('converts the port to a number', () => {
    expect(validateEnv(validEnv).API_PORT).toBe(3000);
  });

  it('splits the origin list and trims each origin', () => {
    const env = validateEnv({
      ...validEnv,
      CORS_ORIGINS: ' http://localhost:3001 , http://127.0.0.1:3001 ,',
    });

    expect(env.CORS_ORIGINS).toEqual([
      'http://localhost:3001',
      'http://127.0.0.1:3001',
    ]);
  });

  it('keeps only the declared variables', () => {
    const env = validateEnv({ ...validEnv, PATH: '/usr/bin' });

    expect(env).not.toHaveProperty('PATH');
  });

  it.each(Object.keys(validEnv))('fails when %s is missing', (key) => {
    const env: Record<string, unknown> = { ...validEnv };
    delete env[key];

    expect(() => validateEnv(env)).toThrow(key);
  });

  it.each(['abc', '0', '65536', '3000.5'])('rejects the port %s', (port) => {
    expect(() => validateEnv({ ...validEnv, API_PORT: port })).toThrow(
      'API_PORT',
    );
  });

  it.each(['', ' , ', 'localhost:3001', 'http://localhost:3001/', '*'])(
    'rejects the origin list "%s"',
    (origins) => {
      expect(() => validateEnv({ ...validEnv, CORS_ORIGINS: origins })).toThrow(
        'CORS_ORIGINS',
      );
    },
  );

  it('accepts a database URL whose host is a Docker service name', () => {
    const url = 'postgres://prueba:prueba123@db:5432/productos_upc';

    expect(validateEnv({ ...validEnv, DATABASE_URL: url }).DATABASE_URL).toBe(
      url,
    );
  });

  it.each([
    'mysql://prueba:prueba123@localhost:3306/productos_upc',
    'localhost:5432/productos_upc',
    'not a url',
  ])('rejects the database URL "%s"', (url) => {
    expect(() => validateEnv({ ...validEnv, DATABASE_URL: url })).toThrow(
      'DATABASE_URL',
    );
  });

  it('does not reveal the database URL in the error', () => {
    const url = 'mysql://prueba:secret-password@localhost/db';

    expect(() => validateEnv({ ...validEnv, DATABASE_URL: url })).not.toThrow(
      'secret-password',
    );
  });

  it('rejects a JWT secret shorter than 32 characters without revealing it', () => {
    const secret = 'cambia-este-secreto';

    expect(() => validateEnv({ ...validEnv, JWT_SECRET: secret })).toThrow(
      'JWT_SECRET',
    );
    expect(() => validateEnv({ ...validEnv, JWT_SECRET: secret })).not.toThrow(
      secret,
    );
  });

  it.each(['59', '3601', '15m'])(
    'rejects the access token lifetime %s',
    (ttl) => {
      expect(() =>
        validateEnv({ ...validEnv, JWT_ACCESS_TTL_SECONDS: ttl }),
      ).toThrow('JWT_ACCESS_TTL_SECONDS');
    },
  );

  it.each([
    ['false', false],
    ['true', true],
    [' true ', true],
  ])('reads COOKIE_SECURE=%p as %p', (raw, expected) => {
    expect(validateEnv({ ...validEnv, COOKIE_SECURE: raw }).COOKIE_SECURE).toBe(
      expected,
    );
  });

  it.each(['no', '0', '1', 'False', ''])(
    'rejects COOKIE_SECURE=%p instead of guessing',
    (raw) => {
      expect(() => validateEnv({ ...validEnv, COOKIE_SECURE: raw })).toThrow(
        'COOKIE_SECURE',
      );
    },
  );

  it.each(['0', '31'])('rejects REFRESH_TOKEN_TTL_DAYS=%s', (days) => {
    expect(() =>
      validateEnv({ ...validEnv, REFRESH_TOKEN_TTL_DAYS: days }),
    ).toThrow('REFRESH_TOKEN_TTL_DAYS');
  });

  it.each(['AUTH_THROTTLE_LIMIT', 'AUTH_THROTTLE_TTL_SECONDS'])(
    'rejects zero for %s',
    (key) => {
      expect(() => validateEnv({ ...validEnv, [key]: '0' })).toThrow(key);
    },
  );

  it.each(['INITIAL_ADMIN_USERNAME', 'INITIAL_MANAGER_USERNAME'])(
    'rejects %s when it is not an email',
    (key) => {
      expect(() => validateEnv({ ...validEnv, [key]: 'admin' })).toThrow(key);
    },
  );

  it.each(['INITIAL_ADMIN_PASSWORD', 'INITIAL_MANAGER_PASSWORD'])(
    'rejects %s shorter than 8 characters without revealing it',
    (key) => {
      const env = { ...validEnv, [key]: 'corta7!' };

      expect(() => validateEnv(env)).toThrow(key);
      expect(() => validateEnv(env)).not.toThrow('corta7!');
    },
  );
});

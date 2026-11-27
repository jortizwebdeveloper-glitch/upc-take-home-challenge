import { validateEnv } from './env.validation';

const validEnv = {
  API_PORT: '3000',
  CORS_ORIGINS: 'http://localhost:3001',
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

  it.each(['API_PORT', 'CORS_ORIGINS'])('fails when %s is missing', (key) => {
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
});

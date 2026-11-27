import { validateEnv } from './env.validation';

const validEnv = {
  API_PORT: '3000',
  CORS_ORIGINS: 'http://localhost:3001',
  DATABASE_URL: 'postgresql://prueba:prueba123@localhost:5432/productos_upc',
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
});

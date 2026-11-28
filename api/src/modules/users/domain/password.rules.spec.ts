import { validateNewPassword } from './password.rules';

const codesOf = (password: string): string[] =>
  validateNewPassword(password).map((problem) => problem.code);

describe('validateNewPassword', () => {
  it.each(['Admin123!', 'Manager123!', '12345678', 'una frase larga'])(
    'accepts "%s"',
    (password) => {
      expect(validateNewPassword(password)).toEqual([]);
    },
  );

  it.each(['', 'Abc123!', '1234567'])(
    'rejects "%s" as too short',
    (password) => {
      expect(codesOf(password)).toEqual(['CONTRASENA_MUY_CORTA']);
    },
  );

  it('counts an emoji as one character, not as two code units', () => {
    expect(codesOf('🔑🔑🔑🔑🔑🔑🔑')).toEqual(['CONTRASENA_MUY_CORTA']);
    expect(codesOf('🔑🔑🔑🔑🔑🔑🔑🔑')).toEqual([]);
  });

  it('accepts exactly 72 bytes', () => {
    expect(codesOf('a'.repeat(72))).toEqual([]);
  });

  it('rejects 73 bytes because bcrypt would silently ignore the rest', () => {
    expect(codesOf('a'.repeat(73))).toEqual(['CONTRASENA_MUY_LARGA']);
  });

  it('measures bytes in UTF-8, so accented letters count double', () => {
    expect(codesOf('ñ'.repeat(36))).toEqual([]);
    expect(codesOf('ñ'.repeat(37))).toEqual(['CONTRASENA_MUY_LARGA']);
  });

  it('returns messages in Spanish for the password field', () => {
    expect(validateNewPassword('corta')).toEqual([
      {
        field: 'password',
        code: 'CONTRASENA_MUY_CORTA',
        message: 'La contraseña debe tener al menos 8 caracteres.',
      },
    ]);
  });
});

export const PASSWORD_MIN_CHARACTERS = 8;
export const PASSWORD_MAX_BYTES = 72;

export interface PasswordProblem {
  readonly field: 'password';
  readonly code: 'CONTRASENA_MUY_CORTA' | 'CONTRASENA_MUY_LARGA';
  readonly message: string;
}

const encoder = new TextEncoder();

export function validateNewPassword(password: string): PasswordProblem[] {
  const problems: PasswordProblem[] = [];

  if ([...password].length < PASSWORD_MIN_CHARACTERS) {
    problems.push({
      field: 'password',
      code: 'CONTRASENA_MUY_CORTA',
      message: `La contraseña debe tener al menos ${PASSWORD_MIN_CHARACTERS} caracteres.`,
    });
  }

  if (encoder.encode(password).length > PASSWORD_MAX_BYTES) {
    problems.push({
      field: 'password',
      code: 'CONTRASENA_MUY_LARGA',
      message: `La contraseña no puede ocupar más de ${PASSWORD_MAX_BYTES} bytes; las letras con tilde y los emojis ocupan más de uno.`,
    });
  }

  return problems;
}

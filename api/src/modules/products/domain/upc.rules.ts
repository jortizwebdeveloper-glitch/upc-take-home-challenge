export const UPC_LENGTH = 12;

const ZERO = '0'.charCodeAt(0);
const DIGITS_ONLY = /^\d+$/;
const SCIENTIFIC_NOTATION = /^\d+(\.\d+)?e[+-]?\d+$/i;

export type UpcFormatReason =
  | 'ONCE_DIGITOS'
  | 'NOTACION_CIENTIFICA'
  | 'CARACTERES_NO_NUMERICOS'
  | 'LARGO_INVALIDO';

export type UpcProblem =
  | {
      readonly code: 'UPC_FORMATO_INVALIDO';
      readonly reason: UpcFormatReason;
      readonly message: string;
      readonly suggestion?: string;
    }
  | {
      readonly code: 'UPC_DIGITO_VERIFICADOR';
      readonly expectedDigit: string;
      readonly message: string;
    };

function digitAt(text: string, index: number): number {
  return text.charCodeAt(index) - ZERO;
}

export function upcCheckDigit(first11: string): string {
  if (first11.length !== UPC_LENGTH - 1 || !DIGITS_ONLY.test(first11)) {
    throw new Error('upcCheckDigit needs exactly 11 digits');
  }

  let sum = 0;
  for (let index = 0; index < first11.length; index += 1) {
    sum += digitAt(first11, index) * (index % 2 === 0 ? 3 : 1);
  }

  return String((10 - (sum % 10)) % 10);
}

function hasValidCheckDigit(code: string): boolean {
  return upcCheckDigit(code.slice(0, -1)) === code.slice(-1);
}

function formatProblem(code: string): UpcProblem {
  if (code.length === 0) {
    return {
      code: 'UPC_FORMATO_INVALIDO',
      reason: 'LARGO_INVALIDO',
      message: 'El código está vacío; el código UPC tiene 12 dígitos.',
    };
  }

  if (SCIENTIFIC_NOTATION.test(code)) {
    return {
      code: 'UPC_FORMATO_INVALIDO',
      reason: 'NOTACION_CIENTIFICA',
      message:
        'El código está en notación científica (lo hace Excel); no se puede recuperar el código original.',
    };
  }

  if (!DIGITS_ONLY.test(code)) {
    return {
      code: 'UPC_FORMATO_INVALIDO',
      reason: 'CARACTERES_NO_NUMERICOS',
      message: 'El código solo puede tener dígitos (0-9).',
    };
  }

  if (code.length === UPC_LENGTH - 1) {
    const withZero = `0${code}`;
    return hasValidCheckDigit(withZero)
      ? {
          code: 'UPC_FORMATO_INVALIDO',
          reason: 'ONCE_DIGITOS',
          message: `Tiene 11 dígitos. Con un cero a la izquierda sería ${withZero}.`,
          suggestion: withZero,
        }
      : {
          code: 'UPC_FORMATO_INVALIDO',
          reason: 'ONCE_DIGITOS',
          message: 'Tiene 11 dígitos; el código UPC tiene 12.',
        };
  }

  return {
    code: 'UPC_FORMATO_INVALIDO',
    reason: 'LARGO_INVALIDO',
    message: `Tiene ${code.length} dígitos; el código UPC tiene 12.`,
  };
}

export function validateUpc(code: string): UpcProblem | null {
  if (code.length !== UPC_LENGTH || !DIGITS_ONLY.test(code)) {
    return formatProblem(code);
  }

  const expectedDigit = upcCheckDigit(code.slice(0, -1));
  if (expectedDigit !== code.slice(-1)) {
    return {
      code: 'UPC_DIGITO_VERIFICADOR',
      expectedDigit,
      message: `El dígito verificador no corresponde: debería terminar en ${expectedDigit}.`,
    };
  }

  return null;
}

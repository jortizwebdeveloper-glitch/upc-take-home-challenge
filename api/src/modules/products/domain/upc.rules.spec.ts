import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { upcCheckDigit, validateUpc } from './upc.rules';

describe('upcCheckDigit', () => {
  it.each([
    ['03600029145', '2'],
    ['01043321819', '4'],
    ['60013389083', '9'],
    ['00000000000', '0'],
  ])('computes %s → %s', (first11, digit) => {
    expect(upcCheckDigit(first11)).toBe(digit);
  });

  it.each(['0360002914', '036000291452', '0360002914a'])(
    'refuses %p because it is not 11 digits',
    (value) => {
      expect(() => upcCheckDigit(value)).toThrow();
    },
  );
});

describe('validateUpc', () => {
  it.each(['036000291452', '010433218194', '000000000000'])(
    'accepts %s, keeping its leading zeros',
    (code) => {
      expect(validateUpc(code)).toBeNull();
    },
  );

  it('suggests the lost leading zero for 11 digits (CSV line 32)', () => {
    expect(validateUpc('10433218194')).toEqual({
      code: 'UPC_FORMATO_INVALIDO',
      reason: 'ONCE_DIGITOS',
      message:
        'Tiene 11 dígitos. Con un cero a la izquierda sería 010433218194.',
      suggestion: '010433218194',
    });
  });

  it('does not suggest a zero that would give an invalid check digit', () => {
    expect(validateUpc('10433218195')).toEqual({
      code: 'UPC_FORMATO_INVALIDO',
      reason: 'ONCE_DIGITOS',
      message: 'Tiene 11 dígitos; el código UPC tiene 12.',
    });
  });

  it.each(['4.24E+11', '4.24e+11', '4E11'])(
    'detects scientific notation in %s (CSV line 39)',
    (code) => {
      expect(validateUpc(code)).toMatchObject({
        code: 'UPC_FORMATO_INVALIDO',
        reason: 'NOTACION_CIENTIFICA',
      });
    },
  );

  it.each(['32871O122691', '03600029145-', ' 863794026546 '])(
    'rejects the non digit characters in %p (CSV lines 45 and 54)',
    (code) => {
      expect(validateUpc(code)).toMatchObject({
        code: 'UPC_FORMATO_INVALIDO',
        reason: 'CARACTERES_NO_NUMERICOS',
      });
    },
  );

  it.each(['', '1234567890', '0360002914520'])(
    'rejects the length of %p',
    (code) => {
      expect(validateUpc(code)).toMatchObject({
        code: 'UPC_FORMATO_INVALIDO',
        reason: 'LARGO_INVALIDO',
      });
    },
  );

  it('reports the expected check digit (CSV line 49)', () => {
    expect(validateUpc('600133890832')).toEqual({
      code: 'UPC_DIGITO_VERIFICADOR',
      expectedDigit: '9',
      message: 'El dígito verificador no corresponde: debería terminar en 9.',
    });
  });
});

describe('validateUpc against data/productos.csv', () => {
  const csv = readFileSync(
    join(__dirname, '..', '..', '..', '..', '..', 'data', 'productos.csv'),
    'utf8',
  );
  const twelveDigitCodes = [
    ...new Set(
      [...csv.matchAll(/(?<![\d.])\d{12}(?![\d.])/g)].map((match) => match[0]),
    ),
  ];

  it('finds the 115 distinct twelve digit codes of the analysis', () => {
    expect(twelveDigitCodes).toHaveLength(115);
  });

  it('confirms that only one of them has a wrong check digit (Id 106)', () => {
    const invalid = twelveDigitCodes.filter(
      (code) => validateUpc(code) !== null,
    );

    expect(invalid).toEqual(['600133890832']);
  });
});

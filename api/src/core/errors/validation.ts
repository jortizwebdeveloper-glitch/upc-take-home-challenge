import { ValidationPipe } from '@nestjs/common';
import { type ValidationError } from 'class-validator';
import { AppException } from './app.exception';
import { type FieldError } from './error-catalog';

const CONSTRAINT_CODES: Readonly<Record<string, string>> = {
  isDefined: 'CAMPO_OBLIGATORIO',
  isNotEmpty: 'CAMPO_OBLIGATORIO',
  isString: 'TIPO_INVALIDO',
  isInt: 'TIPO_INVALIDO',
  isNumber: 'TIPO_INVALIDO',
  isBoolean: 'TIPO_INVALIDO',
  isArray: 'TIPO_INVALIDO',
  isObject: 'TIPO_INVALIDO',
  isEnum: 'VALOR_NO_PERMITIDO',
  isIn: 'VALOR_NO_PERMITIDO',
  length: 'LONGITUD_INVALIDA',
  minLength: 'LONGITUD_INVALIDA',
  maxLength: 'LONGITUD_INVALIDA',
};

const CUSTOM_CODE = /^[A-Z][A-Z0-9_]*$/;

function codeFor(constraint: string): string {
  return (
    CONSTRAINT_CODES[constraint] ??
    (CUSTOM_CODE.test(constraint) ? constraint : 'VALOR_INVALIDO')
  );
}

export function toFieldErrors(
  errors: readonly ValidationError[],
  parent?: string,
): FieldError[] {
  return errors.flatMap((error) => {
    const field = parent ? `${parent}.${error.property}` : error.property;
    const own = Object.entries(error.constraints ?? {}).map(
      ([constraint, message]) => ({
        field,
        code: codeFor(constraint),
        message,
      }),
    );

    return [...own, ...toFieldErrors(error.children ?? [], field)];
  });
}

export function createValidationPipe(): ValidationPipe {
  return new ValidationPipe({
    whitelist: true,
    transform: true,
    validationError: { target: false, value: false },
    exceptionFactory: (errors) =>
      new AppException('VALIDACION', toFieldErrors(errors)),
  });
}

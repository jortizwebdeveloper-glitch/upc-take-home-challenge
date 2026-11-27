import { plainToInstance, Type } from 'class-transformer';
import {
  IsNotEmpty,
  IsString,
  Min,
  Validate,
  ValidateNested,
  ValidatorConstraint,
  type ValidatorConstraintInterface,
  validateSync,
} from 'class-validator';
import { toFieldErrors } from './validation';

@ValidatorConstraint({ name: 'UPC_DIGITO_VERIFICADOR' })
class RejectCheckDigit implements ValidatorConstraintInterface {
  validate(): boolean {
    return false;
  }

  defaultMessage(): string {
    return 'El dígito verificador no corresponde.';
  }
}

class Child {
  @IsNotEmpty({ message: 'La descripción es obligatoria.' })
  readonly description!: string;
}

class Sample {
  @IsString({ message: 'El código debe ser texto.' })
  readonly code!: unknown;

  @Validate(RejectCheckDigit)
  readonly upc!: string;

  @Min(1, { message: 'Debe ser al menos 1.' })
  readonly quantity!: number;

  @ValidateNested()
  @Type(() => Child)
  readonly child!: Child;
}

function fieldErrorsOf(plain: object): ReturnType<typeof toFieldErrors> {
  return toFieldErrors(validateSync(plainToInstance(Sample, plain)));
}

describe('toFieldErrors', () => {
  const errors = fieldErrorsOf({
    code: 123,
    upc: '600133890832',
    quantity: 0,
    child: {},
  });

  it('maps standard constraints to catalog codes', () => {
    expect(errors).toContainEqual({
      field: 'code',
      code: 'TIPO_INVALIDO',
      message: 'El código debe ser texto.',
    });
  });

  it('uses the name of a custom constraint as its code', () => {
    expect(errors).toContainEqual({
      field: 'upc',
      code: 'UPC_DIGITO_VERIFICADOR',
      message: 'El dígito verificador no corresponde.',
    });
  });

  it('falls back to VALOR_INVALIDO for unmapped constraints', () => {
    expect(errors).toContainEqual({
      field: 'quantity',
      code: 'VALOR_INVALIDO',
      message: 'Debe ser al menos 1.',
    });
  });

  it('flattens nested errors with a dotted path', () => {
    expect(errors).toContainEqual({
      field: 'child.description',
      code: 'CAMPO_OBLIGATORIO',
      message: 'La descripción es obligatoria.',
    });
  });

  it('returns no errors for a valid object', () => {
    expect(
      fieldErrorsOf({
        code: 'A',
        upc: undefined,
        quantity: 1,
        child: { description: 'x' },
      }).filter((error) => error.field !== 'upc'),
    ).toEqual([]);
  });
});

import { QueryFailedError } from 'typeorm';
import { type ErrorCode, type FieldError } from './error-catalog';

export const SQL_STATE = {
  UNIQUE_VIOLATION: '23505',
  FOREIGN_KEY_VIOLATION: '23503',
} as const;

type ConstraintSqlState = (typeof SQL_STATE)[keyof typeof SQL_STATE];

const CONSTRAINT_SQL_STATES: ReadonlySet<string> = new Set(
  Object.values(SQL_STATE),
);

export interface ConstraintViolation {
  readonly sqlState: ConstraintSqlState;
  readonly constraint: string;
}

export interface ConstraintError {
  readonly code: ErrorCode;
  readonly errors?: FieldError[];
}

export type ConstraintErrorMap = Readonly<Record<string, ConstraintError>>;

export const CONSTRAINT_ERRORS: ConstraintErrorMap = {
  uq_products_upc_code_active: {
    code: 'UPC_DUPLICADO',
    errors: [
      {
        field: 'upcCode',
        code: 'UPC_DUPLICADO',
        message: 'Ya existe un producto vigente con ese código UPC.',
      },
    ],
  },
  fk_products_subcategory: {
    code: 'VALIDACION',
    errors: [
      {
        field: 'subcategoryCode',
        code: 'SUBCATEGORIA_NO_PERTENECE',
        message: 'La subcategoría no existe o no pertenece a la categoría.',
      },
    ],
  },
};

function isConstraintSqlState(value: unknown): value is ConstraintSqlState {
  return typeof value === 'string' && CONSTRAINT_SQL_STATES.has(value);
}

export function readConstraintViolation(
  error: unknown,
): ConstraintViolation | null {
  if (!(error instanceof QueryFailedError)) {
    return null;
  }

  const { code, constraint } = error.driverError as {
    code?: unknown;
    constraint?: unknown;
  };

  if (!isConstraintSqlState(code) || typeof constraint !== 'string') {
    return null;
  }

  return { sqlState: code, constraint };
}

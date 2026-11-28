import { HttpStatus } from '@nestjs/common';

interface CatalogEntry {
  readonly status: HttpStatus;
  readonly message: string;
}

export const ERROR_CATALOG = {
  VALIDACION: {
    status: HttpStatus.BAD_REQUEST,
    message: 'Hay campos con errores.',
  },
  SOLICITUD_INVALIDA: {
    status: HttpStatus.BAD_REQUEST,
    message: 'La solicitud no es válida.',
  },
  NO_AUTENTICADO: {
    status: HttpStatus.UNAUTHORIZED,
    message: 'Necesitas iniciar sesión.',
  },
  CREDENCIALES_INVALIDAS: {
    status: HttpStatus.UNAUTHORIZED,
    message: 'Usuario o contraseña incorrectos.',
  },
  SIN_PERMISO: {
    status: HttpStatus.FORBIDDEN,
    message: 'No tienes permiso para realizar esta acción.',
  },
  NO_ENCONTRADO: {
    status: HttpStatus.NOT_FOUND,
    message: 'El recurso solicitado no existe.',
  },
  UPC_DUPLICADO: {
    status: HttpStatus.CONFLICT,
    message: 'Ya existe un producto vigente con ese código UPC.',
  },
  DEMASIADOS_INTENTOS: {
    status: HttpStatus.TOO_MANY_REQUESTS,
    message: 'Demasiados intentos. Espera un momento y vuelve a intentarlo.',
  },
  SERVICIO_NO_DISPONIBLE: {
    status: HttpStatus.SERVICE_UNAVAILABLE,
    message:
      'El servicio no está disponible en este momento. Intenta de nuevo en unos minutos.',
  },
  ERROR_INTERNO: {
    status: HttpStatus.INTERNAL_SERVER_ERROR,
    message:
      'Ocurrió un error inesperado. Comparte el código de referencia con soporte.',
  },
} as const satisfies Record<string, CatalogEntry>;

export type ErrorCode = keyof typeof ERROR_CATALOG;

export interface FieldError {
  readonly field: string;
  readonly code: string;
  readonly message: string;
}

export interface ErrorBody {
  readonly statusCode: number;
  readonly code: ErrorCode;
  readonly message: string;
  readonly errors?: FieldError[];
  readonly reference?: string;
}

interface ErrorBodyOptions {
  readonly statusCode?: number;
  readonly errors?: FieldError[];
  readonly reference?: string;
}

export function buildErrorBody(
  code: ErrorCode,
  options: ErrorBodyOptions = {},
): ErrorBody {
  const { status, message } = ERROR_CATALOG[code];

  return {
    statusCode: options.statusCode ?? status,
    code,
    message,
    ...(options.errors && { errors: options.errors }),
    ...(options.reference && { reference: options.reference }),
  };
}

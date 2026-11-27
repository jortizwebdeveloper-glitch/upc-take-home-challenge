import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { type Request, type Response } from 'express';
import { requestPath } from '../http/request-path';
import { isServerError } from '../http/status';
import { AppException } from './app.exception';
import {
  CONSTRAINT_ERRORS,
  type ConstraintErrorMap,
  readConstraintViolation,
} from './database-errors';
import {
  buildErrorBody,
  type ErrorBody,
  type ErrorCode,
} from './error-catalog';

const CODES_BY_STATUS: Readonly<Partial<Record<number, ErrorCode>>> = {
  [HttpStatus.BAD_REQUEST]: 'SOLICITUD_INVALIDA',
  [HttpStatus.UNAUTHORIZED]: 'NO_AUTENTICADO',
  [HttpStatus.FORBIDDEN]: 'SIN_PERMISO',
  [HttpStatus.NOT_FOUND]: 'NO_ENCONTRADO',
  [HttpStatus.TOO_MANY_REQUESTS]: 'DEMASIADOS_INTENTOS',
  [HttpStatus.SERVICE_UNAVAILABLE]: 'SERVICIO_NO_DISPONIBLE',
};

export function createReference(): string {
  return `ERR-${randomBytes(3).toString('hex').toUpperCase()}`;
}

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('Exceptions');

  constructor(
    private readonly constraintErrors: ConstraintErrorMap = CONSTRAINT_ERRORS,
  ) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();
    const body = this.toBody(exception, request);

    if (response.headersSent) {
      return;
    }

    response.status(body.statusCode).json(body);
  }

  private toBody(exception: unknown, request: Request): ErrorBody {
    if (exception instanceof AppException) {
      return exception.body;
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const code =
        CODES_BY_STATUS[status] ??
        (isServerError(status) ? undefined : 'SOLICITUD_INVALIDA');

      if (code) {
        return buildErrorBody(code, { statusCode: status });
      }
    }

    const violation = readConstraintViolation(exception);
    const constraintError =
      violation && this.constraintErrors[violation.constraint];
    if (constraintError) {
      return buildErrorBody(constraintError.code, {
        errors: constraintError.errors,
      });
    }

    const reference = createReference();
    this.logger.error(
      `${reference} ${request.method} ${requestPath(request)}`,
      exception instanceof Error ? exception.stack : String(exception),
    );

    return buildErrorBody('ERROR_INTERNO', { reference });
  }
}

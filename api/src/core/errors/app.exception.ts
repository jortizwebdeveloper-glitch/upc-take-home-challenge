import { HttpException } from '@nestjs/common';
import {
  buildErrorBody,
  type ErrorBody,
  type ErrorCode,
  type FieldError,
} from './error-catalog';

export class AppException extends HttpException {
  readonly body: ErrorBody;

  constructor(code: ErrorCode, errors?: FieldError[]) {
    const body = buildErrorBody(code, { errors });
    super(body, body.statusCode);
    this.body = body;
  }
}

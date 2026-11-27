import { Logger } from '@nestjs/common';
import { type NextFunction, type Request, type Response } from 'express';
import { requestPath } from './request-path';
import { isClientError, isServerError } from './status';

type Middleware = (
  request: Request,
  response: Response,
  next: NextFunction,
) => void;

export function requestLogger(logger = new Logger('HTTP')): Middleware {
  return (request, response, next) => {
    const startedAt = process.hrtime.bigint();

    response.on('finish', () => {
      const elapsedMs = Number(process.hrtime.bigint() - startedAt) / 1e6;
      const line = `${request.method} ${requestPath(request)} ${response.statusCode} ${elapsedMs.toFixed(0)}ms`;

      if (isServerError(response.statusCode)) {
        logger.error(line);
      } else if (isClientError(response.statusCode)) {
        logger.warn(line);
      } else {
        logger.log(line);
      }
    });

    next();
  };
}

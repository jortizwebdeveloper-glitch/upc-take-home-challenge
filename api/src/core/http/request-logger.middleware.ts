import { Logger } from '@nestjs/common';
import { type NextFunction, type Request, type Response } from 'express';
import { requestPath } from './request-path';
import { isClientError, isServerError } from './status';

type Middleware = (
  request: Request,
  response: Response,
  next: NextFunction,
) => void;

interface RequestLoggerOptions {
  readonly logger?: Logger;
  readonly quietPaths?: readonly string[];
}

export function requestLogger({
  logger = new Logger('HTTP'),
  quietPaths = [],
}: RequestLoggerOptions = {}): Middleware {
  const quiet = new Set(quietPaths);

  return (request, response, next) => {
    const startedAt = process.hrtime.bigint();

    response.on('finish', () => {
      const path = requestPath(request);
      const status = response.statusCode;
      const elapsedMs = Number(process.hrtime.bigint() - startedAt) / 1e6;
      const line = `${request.method} ${path} ${status} ${elapsedMs.toFixed(0)}ms`;

      if (isServerError(status)) {
        logger.error(line);
      } else if (isClientError(status)) {
        logger.warn(line);
      } else if (!quiet.has(path)) {
        logger.log(line);
      }
    });

    next();
  };
}

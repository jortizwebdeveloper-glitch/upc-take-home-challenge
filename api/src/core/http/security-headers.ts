import { type RequestHandler } from 'express';
import helmet from 'helmet';

const apiHeaders = helmet({
  contentSecurityPolicy: {
    useDefaults: false,
    directives: {
      defaultSrc: ["'none'"],
      frameAncestors: ["'none'"],
    },
  },
  frameguard: { action: 'deny' },
  strictTransportSecurity: false,
});

const docsHeaders = helmet({
  contentSecurityPolicy: {
    useDefaults: false,
    directives: {
      defaultSrc: ["'none'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", 'data:'],
      fontSrc: ["'self'"],
      connectSrc: ["'self'"],
      frameAncestors: ["'none'"],
    },
  },
  frameguard: { action: 'deny' },
  strictTransportSecurity: false,
});

export function securityHeaders(docsPath: string): RequestHandler {
  const docsPrefix = `/${docsPath}`;

  return (request, response, next) => {
    const isDocs =
      request.path === docsPrefix || request.path.startsWith(`${docsPrefix}/`);
    const headers = isDocs ? docsHeaders : apiHeaders;

    headers(request, response, next);
  };
}

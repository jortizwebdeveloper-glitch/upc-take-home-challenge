const BEARER = /^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/;

export function readBearerToken(header: string | undefined): string | null {
  if (header === undefined) {
    return null;
  }

  return BEARER.exec(header)?.[1] ?? null;
}

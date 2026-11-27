const CLIENT_ERROR_MIN = 400;
const SERVER_ERROR_MIN = 500;

export function isServerError(status: number): boolean {
  return status >= SERVER_ERROR_MIN;
}

export function isClientError(status: number): boolean {
  return status >= CLIENT_ERROR_MIN && status < SERVER_ERROR_MIN;
}

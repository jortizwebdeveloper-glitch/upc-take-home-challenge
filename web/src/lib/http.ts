import { getAccessToken, setAccessToken } from "./session";

export const API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000";

export interface FieldError {
  readonly field: string;
  readonly code: string;
  readonly message: string;
}

interface ErrorBody {
  statusCode?: number;
  code?: string;
  message?: string;
  errors?: FieldError[];
  reference?: string;
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly errors: readonly FieldError[] = [],
    readonly reference?: string,
  ) {
    super(message);
  }
}

let refreshing: Promise<string | null> | null = null;

async function call(path: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(`${API_URL}${path}`, {
      ...init,
      credentials: "include",
    });
  } catch {
    throw new ApiError(
      0,
      "SIN_CONEXION",
      "No se pudo conectar con la API. Revisa que esté en marcha.",
    );
  }
}

async function toApiError(response: Response): Promise<ApiError> {
  const body = (await response.json().catch(() => ({}))) as ErrorBody;
  return new ApiError(
    response.status,
    body.code ?? "ERROR_INTERNO",
    body.message ?? "Ocurrió un error inesperado.",
    body.errors ?? [],
    body.reference,
  );
}

export function refreshSession(): Promise<string | null> {
  refreshing ??= call("/auth/refresh", { method: "POST" })
    .then(async (response) => {
      const token = response.ok
        ? ((await response.json()) as { accessToken: string }).accessToken
        : null;
      setAccessToken(token);
      return token;
    })
    .catch(() => {
      setAccessToken(null);
      return null;
    })
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

export async function request<T>(
  path: string,
  { method = "GET", body }: { method?: string; body?: unknown } = {},
): Promise<T> {
  const send = (token: string | null) =>
    call(path, {
      method,
      headers: {
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });

  let response = await send(getAccessToken());
  if (response.status === 401 && !path.startsWith("/auth/")) {
    const token = await refreshSession();
    if (token) {
      response = await send(token);
    }
  }

  if (!response.ok) {
    throw await toApiError(response);
  }
  return response.status === 204
    ? (undefined as T)
    : ((await response.json()) as T);
}

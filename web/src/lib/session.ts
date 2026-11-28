export type Role = "admin" | "manager";

export interface SessionUser {
  readonly username: string;
  readonly role: Role;
}

let accessToken: string | null = null;

export function getAccessToken(): string | null {
  return accessToken;
}

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

export function readUser(token: string): SessionUser | null {
  try {
    const payload = token.split(".")[1] ?? "";
    const json = atob(payload.replace(/-/g, "+").replace(/_/g, "/"));
    const claims = JSON.parse(
      new TextDecoder().decode(Uint8Array.from(json, (c) => c.charCodeAt(0))),
    ) as { username?: unknown; role?: unknown };
    return typeof claims.username === "string" &&
      (claims.role === "admin" || claims.role === "manager")
      ? { username: claims.username, role: claims.role }
      : null;
  } catch {
    return null;
  }
}

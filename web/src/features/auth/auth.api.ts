import { request } from "@/lib/http";

export function login(username: string, password: string) {
  return request<{ accessToken: string }>("/auth/login", {
    method: "POST",
    body: { username, password },
  });
}

export function logout() {
  return request<void>("/auth/logout", { method: "POST" });
}

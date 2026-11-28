"use client";

import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { refreshSession } from "@/lib/http";
import { readUser, type SessionUser, setAccessToken } from "@/lib/session";
import * as auth from "./auth.api";

type Status = "loading" | "authenticated" | "anonymous";

interface Session {
  readonly status: Status;
  readonly user: SessionUser | null;
  login(username: string, password: string): Promise<void>;
  logout(): Promise<void>;
  expire(): void;
}

const SessionContext = createContext<Session | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [status, setStatus] = useState<Status>("loading");

  const start = useCallback((token: string | null) => {
    const current = token ? readUser(token) : null;
    setAccessToken(current ? token : null);
    setUser(current);
    setStatus(current ? "authenticated" : "anonymous");
  }, []);

  useEffect(() => {
    void refreshSession().then(start);
  }, [start]);

  const login = useCallback(
    async (username: string, password: string) => {
      start((await auth.login(username, password)).accessToken);
    },
    [start],
  );

  const logout = useCallback(async () => {
    await auth.logout().catch(() => undefined);
    start(null);
  }, [start]);

  const expire = useCallback(() => start(null), [start]);

  const value = useMemo(
    () => ({ status, user, login, logout, expire }),
    [status, user, login, logout, expire],
  );

  return (
    <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
  );
}

export function useSession(): Session {
  const session = useContext(SessionContext);
  if (!session) {
    throw new Error("useSession must be used inside SessionProvider");
  }
  return session;
}

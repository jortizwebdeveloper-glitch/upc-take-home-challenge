"use client";

import { useRouter } from "next/navigation";
import { type ReactNode, useEffect } from "react";
import { useSession } from "@/features/auth/useSession";

export function AdminOnly({ children }: { children: ReactNode }) {
  const { user } = useSession();
  const router = useRouter();
  const allowed = user?.role === "admin";

  useEffect(() => {
    if (!allowed) {
      router.replace("/products");
    }
  }, [allowed, router]);

  return allowed ? children : null;
}

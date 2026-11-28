"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Button } from "@/components/ui/Button";
import { useSession } from "@/features/auth/useSession";

export default function ProductsLayout({ children }: LayoutProps<"/products">) {
  const { status, user, logout } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (status === "anonymous") {
      router.replace("/login");
    }
  }, [status, router]);

  if (status !== "authenticated" || !user) {
    return <p className="p-6 text-sm text-slate-500">Cargando…</p>;
  }

  return (
    <div className="min-h-screen">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
          <h1 className="font-semibold text-slate-800">Catálogo de Productos UPC</h1>
          <div className="flex items-center gap-3 text-sm">
            <span className="text-slate-500">
              {user.username} · <span className="font-medium">{user.role}</span>
            </span>
            <Button variant="secondary" onClick={() => void logout()}>
              Cerrar sesión
            </Button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl p-4">{children}</main>
    </div>
  );
}

"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { LoginForm } from "@/features/auth/LoginForm";
import { useSession } from "@/features/auth/useSession";

export default function LoginPage() {
  const { status } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (status === "authenticated") {
      router.replace("/products");
    }
  }, [status, router]);

  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-md border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-xl font-semibold text-slate-800">
          Catálogo de Productos UPC
        </h1>
        <p className="mb-6 mt-1 text-sm text-slate-500">
          Inicia sesión para continuar.
        </p>
        {status === "anonymous" ? (
          <LoginForm />
        ) : (
          <p className="text-sm text-slate-500">Cargando…</p>
        )}
      </div>
    </main>
  );
}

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
import { useToast } from "@/components/ui/Toast";
import { useSession } from "@/features/auth/useSession";
import { ApiError } from "@/lib/http";
import { listProducts, type Product } from "./products.api";

interface ProductsState {
  readonly products: Product[];
  readonly loading: boolean;
  reload(): Promise<void>;
  fail(error: unknown, fallback: string): void;
}

const ProductsContext = createContext<ProductsState | null>(null);

export function errorText(error: unknown, fallback: string): string {
  if (!(error instanceof ApiError)) {
    return fallback;
  }
  return error.reference
    ? `${error.message} Código de referencia: ${error.reference}.`
    : error.message;
}

export function ProductsProvider({ children }: { children: ReactNode }) {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const { expire } = useSession();
  const notify = useToast();

  const fail = useCallback(
    (error: unknown, fallback: string) => {
      if (error instanceof ApiError && error.status === 401) {
        expire();
        return;
      }
      notify("error", errorText(error, fallback));
    },
    [expire, notify],
  );

  const reload = useCallback(async () => {
    try {
      setProducts(await listProducts());
    } catch (error) {
      fail(error, "No se pudo cargar el catálogo.");
    }
  }, [fail]);

  useEffect(() => {
    let active = true;
    listProducts()
      .then((items) => active && setProducts(items))
      .catch((error: unknown) => active && fail(error, "No se pudo cargar el catálogo."))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [fail]);

  const value = useMemo(
    () => ({ products, loading, reload, fail }),
    [products, loading, reload, fail],
  );

  return (
    <ProductsContext.Provider value={value}>{children}</ProductsContext.Provider>
  );
}

export function useProducts(): ProductsState {
  const state = useContext(ProductsContext);
  if (!state) {
    throw new Error("useProducts must be used inside ProductsProvider");
  }
  return state;
}

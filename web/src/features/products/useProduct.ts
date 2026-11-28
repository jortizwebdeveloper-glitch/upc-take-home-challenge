"use client";

import { useEffect, useState } from "react";
import { ApiError } from "@/lib/http";
import { getProduct, type Product } from "./products.api";
import { useProducts } from "./ProductsContext";

export type ProductLoad =
  | { state: "loading" }
  | { state: "missing" }
  | { state: "ready"; product: Product };

export function useProduct(id: string): ProductLoad {
  const [load, setLoad] = useState<ProductLoad>({ state: "loading" });
  const { products, fail } = useProducts();
  const version = products.find((item) => String(item.id) === id)?.updatedDate;

  useEffect(() => {
    let active = true;
    getProduct(id)
      .then((product) => active && setLoad({ state: "ready", product }))
      .catch((error: unknown) => {
        if (!active) {
          return;
        }
        if (
          error instanceof ApiError &&
          (error.status === 404 || error.status === 400)
        ) {
          setLoad({ state: "missing" });
        } else {
          fail(error, "No se pudo cargar el producto.");
        }
      });
    return () => {
      active = false;
    };
  }, [id, version, fail]);

  return load;
}

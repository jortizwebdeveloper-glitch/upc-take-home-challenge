"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/Toast";
import { deleteProduct, type Product } from "./products.api";
import { useProducts } from "./ProductsContext";

export function useDeleteProduct() {
  const [target, setTarget] = useState<Product | null>(null);
  const [busy, setBusy] = useState(false);
  const { reload, fail } = useProducts();
  const notify = useToast();
  const router = useRouter();

  async function confirm() {
    if (!target) {
      return;
    }
    setBusy(true);
    try {
      await deleteProduct(target.id);
      notify("success", `Se eliminó "${target.upcDescription}".`);
      router.push("/products");
      await reload();
    } catch (error) {
      fail(error, "No se pudo eliminar el producto.");
    } finally {
      setBusy(false);
      setTarget(null);
    }
  }

  const dialog = (
    <ConfirmDialog
      open={target !== null}
      title="Eliminar producto"
      message={
        target
          ? `¿Eliminar "${target.upcDescription}" (${target.upcCode})? Dejará de aparecer en el catálogo.`
          : ""
      }
      confirmLabel="Eliminar"
      busy={busy}
      onConfirm={() => void confirm()}
      onCancel={() => setTarget(null)}
    />
  );

  return { askDelete: setTarget, dialog };
}

"use client";

import { useParams } from "next/navigation";
import { Panel } from "@/components/ui/Panel";
import { AdminOnly } from "@/features/products/AdminOnly";
import { ProductForm } from "@/features/products/ProductForm";
import { useProduct } from "@/features/products/useProduct";

function EditProduct({ id }: { id: string }) {
  const load = useProduct(id);
  if (load.state === "ready") {
    return <ProductForm key={load.product.id} product={load.product} />;
  }
  return (
    <Panel title="Editar producto" closeHref="/products">
      <p className="text-sm text-slate-500">
        {load.state === "loading" ? "Cargando…" : "El producto no existe o fue eliminado."}
      </p>
    </Panel>
  );
}

export default function EditProductPage() {
  const { id } = useParams<{ id: string }>();
  return (
    <AdminOnly>
      <EditProduct key={id} id={id} />
    </AdminOnly>
  );
}

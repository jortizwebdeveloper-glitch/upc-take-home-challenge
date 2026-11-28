"use client";

import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Panel } from "@/components/ui/Panel";
import { useSession } from "@/features/auth/useSession";
import { formatDateTime } from "@/lib/format";
import { useDeleteProduct } from "./useDeleteProduct";
import { useProduct } from "./useProduct";

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className="mt-0.5 text-sm text-slate-800">{value}</dd>
    </div>
  );
}

export function ProductDetail({ id }: { id: string }) {
  const load = useProduct(id);
  const { user } = useSession();
  const { askDelete, dialog } = useDeleteProduct();

  if (load.state === "loading") {
    return (
      <Panel title="Detalle" closeHref="/products">
        <p className="text-sm text-slate-500">Cargando…</p>
      </Panel>
    );
  }
  if (load.state === "missing") {
    return (
      <Panel title="Detalle" closeHref="/products">
        <p className="text-sm text-slate-500">El producto no existe o fue eliminado.</p>
      </Panel>
    );
  }

  const { product } = load;
  return (
    <Panel title="Detalle" closeHref="/products">
      <dl className="space-y-3">
        <Row label="Descripción" value={product.upcDescription} />
        <Row label="Código UPC" value={product.upcCode} />
        <Row
          label="Clasificación"
          value={`${product.categoryCode} / ${product.subcategoryCode}`}
        />
        <Row
          label="Alta"
          value={`${formatDateTime(product.dateAdded)} · ${product.addedBy}`}
        />
        <Row
          label="Última modificación"
          value={`${formatDateTime(product.updatedDate)} · ${product.modifiedBy}`}
        />
      </dl>
      {user?.role === "admin" ? (
        <div className="mt-6 flex gap-2">
          <Link
            href={`/products/${product.id}/edit`}
            className="rounded bg-sky-600 px-3 py-2 text-sm font-medium text-white hover:bg-sky-700"
          >
            Editar
          </Link>
          <Button variant="danger" onClick={() => askDelete(product)}>
            Eliminar
          </Button>
        </div>
      ) : null}
      {dialog}
    </Panel>
  );
}

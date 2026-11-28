"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useSession } from "@/features/auth/useSession";
import { formatDateTime } from "@/lib/format";
import { useDeleteProduct } from "./useDeleteProduct";
import { useProducts } from "./ProductsContext";

export function ProductTable() {
  const { products, loading } = useProducts();
  const { user } = useSession();
  const { id } = useParams<{ id?: string }>();
  const router = useRouter();
  const { askDelete, dialog } = useDeleteProduct();
  const isAdmin = user?.role === "admin";

  return (
    <section className="min-w-0 flex-1 rounded-md border border-slate-200 bg-white">
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
        <h2 className="font-semibold text-slate-800">
          Productos{" "}
          <span className="text-sm font-normal text-slate-500">
            ({products.length})
          </span>
        </h2>
        {isAdmin ? (
          <Link
            href="/products/new"
            className="rounded bg-sky-600 px-3 py-2 text-sm font-medium text-white hover:bg-sky-700"
          >
            Nuevo producto
          </Link>
        ) : null}
      </div>
      {loading ? (
        <p className="p-4 text-sm text-slate-500">Cargando productos…</p>
      ) : products.length === 0 ? (
        <p className="p-4 text-sm text-slate-500">No hay productos.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                <th className="px-4 py-2 font-medium">Código UPC</th>
                <th className="px-4 py-2 font-medium">Descripción</th>
                <th className="px-4 py-2 font-medium">Categoría</th>
                <th className="px-4 py-2 font-medium">Subcategoría</th>
                <th className="px-4 py-2 font-medium">Modificado</th>
                {isAdmin ? <th className="px-4 py-2" /> : null}
              </tr>
            </thead>
            <tbody>
              {products.map((product) => (
                <tr
                  key={product.id}
                  onClick={() => router.push(`/products/${product.id}`)}
                  className={`cursor-pointer border-t border-slate-200 hover:bg-slate-50 ${
                    String(product.id) === id ? "bg-sky-50" : ""
                  }`}
                >
                  <td className="px-4 py-2 font-mono">{product.upcCode}</td>
                  <td className="px-4 py-2">{product.upcDescription}</td>
                  <td className="px-4 py-2">{product.categoryCode}</td>
                  <td className="px-4 py-2">{product.subcategoryCode}</td>
                  <td className="px-4 py-2 whitespace-nowrap text-slate-500">
                    {formatDateTime(product.updatedDate)}
                  </td>
                  {isAdmin ? (
                    <td
                      className="px-4 py-2 whitespace-nowrap text-right"
                      onClick={(event) => event.stopPropagation()}
                    >
                      <Link
                        href={`/products/${product.id}/edit`}
                        className="mr-3 text-sky-600 hover:text-sky-700"
                      >
                        Editar
                      </Link>
                      <button
                        type="button"
                        onClick={() => askDelete(product)}
                        className="text-red-600 hover:text-red-700"
                      >
                        Eliminar
                      </button>
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {dialog}
    </section>
  );
}

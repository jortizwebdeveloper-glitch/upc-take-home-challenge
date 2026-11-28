"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/Field";
import { Panel } from "@/components/ui/Panel";
import { useToast } from "@/components/ui/Toast";
import { ApiError } from "@/lib/http";
import { type ProductErrors, validate } from "./product.rules";
import {
  createProduct,
  listCategories,
  listSubcategories,
  type Product,
  type ProductInput,
  type Subcategory,
  updateProduct,
} from "./products.api";
import { useProducts } from "./ProductsContext";

const EMPTY: ProductInput = {
  upcCode: "",
  upcDescription: "",
  categoryCode: "",
  subcategoryCode: "",
};

const FIELDS = new Set<string>(Object.keys(EMPTY));

export function ProductForm({ product }: { product?: Product }) {
  const [values, setValues] = useState<ProductInput>(
    product
      ? {
          upcCode: product.upcCode,
          upcDescription: product.upcDescription,
          categoryCode: product.categoryCode,
          subcategoryCode: product.subcategoryCode,
        }
      : EMPTY,
  );
  const [errors, setErrors] = useState<ProductErrors>({});
  const [categories, setCategories] = useState<string[]>([]);
  const [loadedSubcategories, setLoadedSubcategories] = useState<{
    categoryCode: string;
    items: Subcategory[];
  }>({ categoryCode: "", items: [] });
  const [busy, setBusy] = useState(false);
  const { products, reload, fail } = useProducts();
  const notify = useToast();
  const router = useRouter();

  useEffect(() => {
    listCategories()
      .then((items) => setCategories(items.map((item) => item.code)))
      .catch((error: unknown) => fail(error, "No se pudieron cargar las categorías."));
  }, [fail]);

  useEffect(() => {
    const categoryCode = values.categoryCode;
    if (!categoryCode) {
      return;
    }
    listSubcategories(categoryCode)
      .then((items) => setLoadedSubcategories({ categoryCode, items }))
      .catch((error: unknown) =>
        fail(error, "No se pudieron cargar las subcategorías."),
      );
  }, [values.categoryCode, fail]);

  const subcategories =
    loadedSubcategories.categoryCode === values.categoryCode
      ? loadedSubcategories.items
      : [];

  const duplicate = products.find(
    (item) => item.upcCode === values.upcCode && item.id !== product?.id,
  );

  function change<K extends keyof ProductInput>(field: K, value: string) {
    setValues((current) => ({
      ...current,
      [field]: value,
      ...(field === "categoryCode" ? { subcategoryCode: "" } : {}),
    }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const found = validate(values);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      return;
    }

    setBusy(true);
    try {
      const saved = product
        ? await updateProduct(product.id, values)
        : await createProduct(values);
      notify(
        "success",
        product
          ? `Se guardaron los cambios de "${saved.upcDescription}".`
          : `Se registró "${saved.upcDescription}".`,
      );
      await reload();
      router.push("/products");
    } catch (error) {
      if (error instanceof ApiError && error.errors.length > 0) {
        const byField: ProductErrors = {};
        for (const item of error.errors) {
          if (FIELDS.has(item.field)) {
            byField[item.field as keyof ProductInput] ??= item.message;
          }
        }
        setErrors(byField);
        if (Object.keys(byField).length === 0) {
          fail(error, "No se pudo guardar el producto.");
        }
      } else {
        fail(error, "No se pudo guardar el producto.");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel
      title={product ? "Editar producto" : "Nuevo producto"}
      closeHref={product ? `/products/${product.id}` : "/products"}
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Input
          label="Código UPC"
          inputMode="numeric"
          maxLength={12}
          value={values.upcCode}
          onChange={(event) => change("upcCode", event.target.value.trim())}
          error={errors.upcCode}
          hint={
            duplicate
              ? `Ya existe un producto vigente con este código: "${duplicate.upcDescription}".`
              : undefined
          }
        />
        <Input
          label="Descripción"
          maxLength={255}
          value={values.upcDescription}
          onChange={(event) => change("upcDescription", event.target.value)}
          error={errors.upcDescription}
        />
        <Select
          label="Categoría"
          value={values.categoryCode}
          onChange={(event) => change("categoryCode", event.target.value)}
          error={errors.categoryCode}
        >
          <option value="">Elige una categoría</option>
          {categories.map((code) => (
            <option key={code} value={code}>
              {code}
            </option>
          ))}
        </Select>
        <Select
          label="Subcategoría"
          value={values.subcategoryCode}
          onChange={(event) => change("subcategoryCode", event.target.value)}
          error={errors.subcategoryCode}
          disabled={!values.categoryCode}
        >
          <option value="">
            {values.categoryCode ? "Elige una subcategoría" : "Primero elige una categoría"}
          </option>
          {subcategories.map((item) => (
            <option key={item.code} value={item.code}>
              {item.code}
            </option>
          ))}
        </Select>
        <div className="flex justify-end gap-2 pt-2">
          <Button
            type="button"
            variant="secondary"
            onClick={() => router.push(product ? `/products/${product.id}` : "/products")}
            disabled={busy}
          >
            Cancelar
          </Button>
          <Button type="submit" disabled={busy}>
            {busy ? "Guardando…" : "Guardar"}
          </Button>
        </div>
      </form>
    </Panel>
  );
}

"use client";

import { AdminOnly } from "@/features/products/AdminOnly";
import { ProductForm } from "@/features/products/ProductForm";

export default function NewProductPage() {
  return (
    <AdminOnly>
      <ProductForm />
    </AdminOnly>
  );
}

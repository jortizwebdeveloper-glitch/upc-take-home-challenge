"use client";

import { useParams } from "next/navigation";
import { ProductDetail } from "@/features/products/ProductDetail";

export default function ProductDetailPage() {
  const { id } = useParams<{ id: string }>();
  return <ProductDetail key={id} id={id} />;
}

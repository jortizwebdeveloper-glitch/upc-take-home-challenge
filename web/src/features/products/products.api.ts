import { request } from "@/lib/http";

export interface Product {
  readonly id: number;
  readonly upcCode: string;
  readonly upcDescription: string;
  readonly categoryCode: string;
  readonly subcategoryCode: string;
  readonly dateAdded: string;
  readonly addedBy: string;
  readonly updatedDate: string;
  readonly modifiedBy: string;
}

export interface ProductInput {
  upcCode: string;
  upcDescription: string;
  categoryCode: string;
  subcategoryCode: string;
}

export interface Subcategory {
  readonly code: string;
  readonly categoryCode: string;
}

export const listProducts = () => request<Product[]>("/products");

export const getProduct = (id: string) => request<Product>(`/products/${id}`);

export const createProduct = (input: ProductInput) =>
  request<Product>("/products", { method: "POST", body: input });

export const updateProduct = (id: number, input: ProductInput) =>
  request<Product>(`/products/${id}`, { method: "PUT", body: input });

export const deleteProduct = (id: number) =>
  request<void>(`/products/${id}`, { method: "DELETE" });

export const listCategories = () =>
  request<{ code: string }[]>("/categories");

export const listSubcategories = (categoryCode: string) =>
  request<Subcategory[]>(
    `/categories/${encodeURIComponent(categoryCode)}/subcategories`,
  );

import { type ProductInput } from "./products.api";

export type ProductErrors = Partial<Record<keyof ProductInput, string>>;

const ZERO = "0".charCodeAt(0);

export function upcCheckDigit(first11: string): string {
  let sum = 0;
  for (let index = 0; index < 11; index += 1) {
    sum += (first11.charCodeAt(index) - ZERO) * (index % 2 === 0 ? 3 : 1);
  }
  return String((10 - (sum % 10)) % 10);
}

export function upcProblem(code: string): string | null {
  if (code.length === 0) {
    return "El código UPC es obligatorio.";
  }
  if (!/^\d+$/.test(code)) {
    return "El código solo puede tener dígitos (0-9).";
  }
  if (code.length !== 12) {
    return `Tiene ${code.length} dígitos; el código UPC tiene 12.`;
  }
  const expected = upcCheckDigit(code.slice(0, 11));
  return expected === code.slice(11)
    ? null
    : `El dígito verificador no corresponde: debería terminar en ${expected}.`;
}

export function validate(input: ProductInput): ProductErrors {
  const errors: ProductErrors = {};
  const upc = upcProblem(input.upcCode);
  if (upc) {
    errors.upcCode = upc;
  }
  if (input.upcDescription.trim().length === 0) {
    errors.upcDescription = "La descripción es obligatoria.";
  }
  if (!input.categoryCode) {
    errors.categoryCode = "Elige una categoría.";
  }
  if (!input.subcategoryCode) {
    errors.subcategoryCode = "Elige una subcategoría.";
  }
  return errors;
}

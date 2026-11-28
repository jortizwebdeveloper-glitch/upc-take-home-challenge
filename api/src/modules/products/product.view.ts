import { formatUtcDateTime } from '../../shared/dates/utc-date-time';
import { type Product } from './product.entity';

export interface ProductView {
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

export function toProductView(product: Product): ProductView {
  return {
    id: product.id,
    upcCode: product.upcCode,
    upcDescription: product.upcDescription,
    categoryCode: product.categoryCode,
    subcategoryCode: product.subcategoryCode,
    dateAdded: formatUtcDateTime(product.dateAdded),
    addedBy: product.addedBy,
    updatedDate: formatUtcDateTime(product.updatedDate),
    modifiedBy: product.modifiedBy,
  };
}

export const SOURCE_COLUMNS = [
  'Id',
  'UpcDescription',
  'UpcCode',
  'CategoryCode',
  'SubCategoryCode',
  'DateAdded',
  'UpdatedDate',
  'AddedBy',
  'ModifiedBy',
] as const;

export type SourceColumn = (typeof SOURCE_COLUMNS)[number];

export interface SourceRow {
  readonly line: number;
  readonly values: readonly string[];
}

export type RejectionCode =
  | 'FILA_MAL_FORMADA'
  | 'CAMPO_OBLIGATORIO'
  | 'LONGITUD_INVALIDA'
  | 'UPC_FORMATO_INVALIDO'
  | 'UPC_DIGITO_VERIFICADOR'
  | 'UPC_DUPLICADO'
  | 'SUBCATEGORIA_NO_PERTENECE'
  | 'FECHA_INVALIDA'
  | 'FECHAS_INCONSISTENTES';

export type OmissionCode = 'DUPLICADO_IDENTICO';

export type WarningCode =
  | 'UPC_CON_ESPACIOS'
  | 'VALOR_CON_ESPACIOS'
  | 'CODIGO_EN_MINUSCULAS'
  | 'ID_ORIGEN_REPETIDO';

export interface ImportIssue<Code extends string> {
  readonly code: Code;
  readonly field?: SourceColumn;
  readonly message: string;
}

export interface UpcFormatIssue extends ImportIssue<'UPC_FORMATO_INVALIDO'> {
  readonly suggestion?: string;
}

export type RejectionIssue =
  ImportIssue<Exclude<RejectionCode, 'UPC_FORMATO_INVALIDO'>> | UpcFormatIssue;

export type WarningIssue = ImportIssue<WarningCode>;

export interface ImportedProduct {
  readonly sourceId: number | null;
  readonly upcCode: string;
  readonly upcDescription: string;
  readonly categoryCode: string;
  readonly subcategoryCode: string;
  readonly dateAdded: Date;
  readonly updatedDate: Date;
  readonly addedBy: string;
  readonly modifiedBy: string;
}

export interface RowReference {
  readonly line: number;
  readonly sourceId: string;
}

export interface ValidRow extends RowReference {
  readonly product: ImportedProduct;
  readonly warnings: readonly WarningIssue[];
}

export interface RejectedRow extends RowReference {
  readonly upcCode: string | null;
  readonly errors: readonly RejectionIssue[];
}

export interface OmittedRow extends RowReference {
  readonly upcCode: string;
  readonly reason: ImportIssue<OmissionCode>;
  readonly duplicateOf: number;
}

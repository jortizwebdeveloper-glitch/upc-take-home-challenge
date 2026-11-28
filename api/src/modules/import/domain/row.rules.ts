import {
  matchesUtcDateTimeFormat,
  parseUtcDateTime,
} from '../../../shared/dates/utc-date-time';
import { normalizeCatalogCode } from '../../catalog/domain/catalog-code.rules';
import { validateUpc } from '../../products/domain/upc.rules';
import {
  type ImportedProduct,
  type RejectedRow,
  type RejectionIssue,
  SOURCE_COLUMNS,
  type SourceColumn,
  type SourceRow,
  type ValidRow,
  type WarningIssue,
} from './import-row';

export type CheckedRow =
  | { readonly status: 'valid'; readonly row: ValidRow }
  | { readonly status: 'rejected'; readonly row: RejectedRow };

type SourceValues = Record<SourceColumn, string>;

const LABELS: Readonly<Record<SourceColumn, string>> = {
  Id: 'el Id',
  UpcDescription: 'la descripción',
  UpcCode: 'el código UPC',
  CategoryCode: 'la categoría',
  SubCategoryCode: 'la subcategoría',
  DateAdded: 'la fecha de alta',
  UpdatedDate: 'la fecha de modificación',
  AddedBy: 'el usuario que dio de alta',
  ModifiedBy: 'el usuario que modificó',
};

const REQUIRED: readonly SourceColumn[] = [
  'UpcCode',
  'UpcDescription',
  'CategoryCode',
  'SubCategoryCode',
  'AddedBy',
  'ModifiedBy',
];

export const MAX_LENGTHS: Readonly<Partial<Record<SourceColumn, number>>> = {
  UpcDescription: 255,
  CategoryCode: 20,
  SubCategoryCode: 20,
  AddedBy: 254,
  ModifiedBy: 254,
};

const SOURCE_ID = /^[1-9]\d{0,9}$/;
const MAX_SOURCE_ID = 2_147_483_647;

export function toSourceId(text: string): number | null {
  if (!SOURCE_ID.test(text)) {
    return null;
  }
  const value = Number(text);
  return value <= MAX_SOURCE_ID ? value : null;
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function characterCount(text: string): number {
  return Array.from(text).length;
}

function readValues(values: readonly string[]): SourceValues {
  return Object.fromEntries(
    SOURCE_COLUMNS.map((column, index) => [column, values[index] ?? '']),
  ) as SourceValues;
}

function spaceWarnings(raw: SourceValues): WarningIssue[] {
  return SOURCE_COLUMNS.filter(
    (column) => raw[column] !== raw[column].trim(),
  ).map((column) =>
    column === 'UpcCode'
      ? {
          code: 'UPC_CON_ESPACIOS',
          field: column,
          message: 'Se quitaron los espacios alrededor del código.',
        }
      : {
          code: 'VALOR_CON_ESPACIOS',
          field: column,
          message: `Se quitaron los espacios alrededor de ${LABELS[column]}.`,
        },
  );
}

function caseWarning(trimmed: SourceValues): WarningIssue | null {
  const changes = (['CategoryCode', 'SubCategoryCode'] as const)
    .filter(
      (column) => trimmed[column] !== normalizeCatalogCode(trimmed[column]),
    )
    .map(
      (column) =>
        `${LABELS[column]} (${trimmed[column]} → ${normalizeCatalogCode(trimmed[column])})`,
    );

  return changes.length === 0
    ? null
    : {
        code: 'CODIGO_EN_MINUSCULAS',
        message: `Se pasaron a mayúsculas ${changes.join(' y ')}.`,
      };
}

function fieldErrors(values: SourceValues): RejectionIssue[] {
  const errors: RejectionIssue[] = [];

  for (const column of REQUIRED) {
    if (values[column].length === 0) {
      errors.push({
        code: 'CAMPO_OBLIGATORIO',
        field: column,
        message: `Falta ${LABELS[column]}.`,
      });
    }
  }

  for (const column of SOURCE_COLUMNS) {
    const max = MAX_LENGTHS[column];
    if (max !== undefined && characterCount(values[column]) > max) {
      errors.push({
        code: 'LONGITUD_INVALIDA',
        field: column,
        message: `${capitalize(LABELS[column])} no puede tener más de ${max} caracteres.`,
      });
    }
  }

  if (values.UpcCode.length > 0) {
    const problem = validateUpc(values.UpcCode);
    if (problem?.code === 'UPC_FORMATO_INVALIDO') {
      errors.push({
        code: problem.code,
        field: 'UpcCode',
        message: problem.message,
        ...(problem.suggestion ? { suggestion: problem.suggestion } : {}),
      });
    } else if (problem) {
      errors.push({
        code: problem.code,
        field: 'UpcCode',
        message: problem.message,
      });
    }
  }

  return errors;
}

function parseDate(
  values: SourceValues,
  column: 'DateAdded' | 'UpdatedDate',
  errors: RejectionIssue[],
): Date | null {
  const text = values[column];
  const date = parseUtcDateTime(text);
  if (date === null) {
    errors.push({
      code: 'FECHA_INVALIDA',
      field: column,
      message: matchesUtcDateTimeFormat(text)
        ? `${capitalize(LABELS[column])} ${text} no existe.`
        : `${capitalize(LABELS[column])} no tiene el formato YYYY-MM-DDTHH:mm:ssZ.`,
    });
  }
  return date;
}

export function checkRow(row: SourceRow): CheckedRow {
  if (row.values.length !== SOURCE_COLUMNS.length) {
    return {
      status: 'rejected',
      row: {
        line: row.line,
        sourceId: (row.values[0] ?? '').trim(),
        upcCode: null,
        errors: [
          {
            code: 'FILA_MAL_FORMADA',
            message: `Tiene ${row.values.length} columnas; se esperan ${SOURCE_COLUMNS.length}. Revisa si algún valor tiene una coma sin comillas.`,
          },
        ],
      },
    };
  }

  const raw = readValues(row.values);
  const trimmed = Object.fromEntries(
    SOURCE_COLUMNS.map((column) => [column, raw[column].trim()]),
  ) as SourceValues;
  const values: SourceValues = {
    ...trimmed,
    CategoryCode: normalizeCatalogCode(trimmed.CategoryCode),
    SubCategoryCode: normalizeCatalogCode(trimmed.SubCategoryCode),
  };

  const errors = fieldErrors(values);
  const dateAdded = parseDate(values, 'DateAdded', errors);
  const updatedDate = parseDate(values, 'UpdatedDate', errors);
  if (dateAdded && updatedDate && updatedDate < dateAdded) {
    errors.push({
      code: 'FECHAS_INCONSISTENTES',
      field: 'UpdatedDate',
      message: `La fecha de modificación (${values.UpdatedDate}) es anterior a la fecha de alta (${values.DateAdded}).`,
    });
  }

  const reference = { line: row.line, sourceId: values.Id };
  if (errors.length > 0 || !dateAdded || !updatedDate) {
    return {
      status: 'rejected',
      row: { ...reference, upcCode: values.UpcCode, errors },
    };
  }

  const lowercase = caseWarning(trimmed);
  const product: ImportedProduct = {
    sourceId: toSourceId(values.Id),
    upcCode: values.UpcCode,
    upcDescription: values.UpcDescription,
    categoryCode: values.CategoryCode,
    subcategoryCode: values.SubCategoryCode,
    dateAdded,
    updatedDate,
    addedBy: values.AddedBy,
    modifiedBy: values.ModifiedBy,
  };

  return {
    status: 'valid',
    row: {
      ...reference,
      product,
      warnings: [...spaceWarnings(raw), ...(lowercase ? [lowercase] : [])],
    },
  };
}

export function headerProblem(header: readonly string[]): string | null {
  const found = header.map((name) => name.trim());
  const matches =
    found.length === SOURCE_COLUMNS.length &&
    SOURCE_COLUMNS.every((column, index) => found[index] === column);

  return matches
    ? null
    : `El encabezado del archivo no es el esperado. Se espera: ${SOURCE_COLUMNS.join(',')}. No se cargó nada.`;
}

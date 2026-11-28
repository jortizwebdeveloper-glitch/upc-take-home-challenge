import { CSV_TRAPS } from './csv-traps.fixture';
import {
  type RejectedRow,
  SOURCE_COLUMNS,
  type SourceRow,
  type ValidRow,
} from './import-row';
import { checkRow, headerProblem, toSourceId } from './row.rules';

function valid(row: SourceRow): ValidRow {
  const checked = checkRow(row);
  if (checked.status !== 'valid') {
    throw new Error(`Expected line ${row.line} to be valid`);
  }
  return checked.row;
}

function rejected(row: SourceRow): RejectedRow {
  const checked = checkRow(row);
  if (checked.status !== 'rejected') {
    throw new Error(`Expected line ${row.line} to be rejected`);
  }
  return checked.row;
}

function codes(row: SourceRow): [string, string | undefined][] {
  return rejected(row).errors.map((issue) => [issue.code, issue.field]);
}

function withValues(
  row: SourceRow,
  changes: Record<number, string>,
): SourceRow {
  return {
    line: row.line,
    values: row.values.map((value, index) => changes[index] ?? value),
  };
}

describe('checkRow', () => {
  it('reads a valid row into a product with UTC dates and the source Id', () => {
    expect(valid(CSV_TRAPS.line3)).toEqual({
      line: 3,
      sourceId: '2',
      warnings: [],
      product: {
        sourceId: 2,
        upcCode: '778100434956',
        upcDescription: 'Leche Entera 1L',
        categoryCode: 'LAC',
        subcategoryCode: 'LAC-LEC',
        dateAdded: new Date('2026-01-19T13:52:50Z'),
        updatedDate: new Date('2026-01-31T14:36:50Z'),
        addedBy: 'mrivera',
        modifiedBy: 'kmartinez',
      },
    });
  });

  it('keeps the leading zero of the UPC as text (line 24)', () => {
    expect(valid(CSV_TRAPS.line24).product.upcCode).toBe('010433218194');
  });

  it.each([CSV_TRAPS.line67, CSV_TRAPS.line72])(
    'accepts commas and quotes that the CSV escaped (line $line)',
    (row) => {
      expect(valid(row).product.upcDescription).toBe(row.values[1]);
    },
  );

  it('rejects 11 digits and keeps the suggestion with the zero (line 32)', () => {
    expect(rejected(CSV_TRAPS.line32)).toEqual({
      line: 32,
      sourceId: '103',
      upcCode: '10433218194',
      errors: [
        {
          code: 'UPC_FORMATO_INVALIDO',
          field: 'UpcCode',
          message:
            'Tiene 11 dígitos. Con un cero a la izquierda sería 010433218194.',
          suggestion: '010433218194',
        },
      ],
    });
  });

  it.each([
    [CSV_TRAPS.line39, 'UPC_FORMATO_INVALIDO', /notación científica/],
    [CSV_TRAPS.line45, 'UPC_FORMATO_INVALIDO', /solo puede tener dígitos/],
    [CSV_TRAPS.line49, 'UPC_DIGITO_VERIFICADOR', /debería terminar en 9/],
  ])('rejects the UPC of line $line without guessing', (row, code, message) => {
    const [issue, ...others] = rejected(row).errors;
    expect(others).toEqual([]);
    expect(issue).toMatchObject({ code, field: 'UpcCode' });
    expect(issue?.message).toMatch(message);
    expect(issue).not.toHaveProperty('suggestion');
  });

  it('trims the spaces around the UPC and warns (line 54)', () => {
    const row = valid(CSV_TRAPS.line54);

    expect(row.product.upcCode).toBe('863794026546');
    expect(row.warnings).toEqual([
      {
        code: 'UPC_CON_ESPACIOS',
        field: 'UpcCode',
        message: 'Se quitaron los espacios alrededor del código.',
      },
    ]);
  });

  it('upper-cases the category codes and warns once (line 62)', () => {
    const row = valid(CSV_TRAPS.line62);

    expect(row.product).toMatchObject({
      categoryCode: 'LAC',
      subcategoryCode: 'LAC-YOG',
    });
    expect(row.warnings).toEqual([
      {
        code: 'CODIGO_EN_MINUSCULAS',
        message:
          'Se pasaron a mayúsculas la categoría (lac → LAC) y la subcategoría (lac-yog → LAC-YOG).',
      },
    ]);
  });

  it('warns with VALOR_CON_ESPACIOS when another value had spaces (B-07)', () => {
    const row = valid(withValues(CSV_TRAPS.line3, { 1: ' Leche Entera 1L ' }));

    expect(row.product.upcDescription).toBe('Leche Entera 1L');
    expect(row.warnings).toEqual([
      {
        code: 'VALOR_CON_ESPACIOS',
        field: 'UpcDescription',
        message: 'Se quitaron los espacios alrededor de la descripción.',
      },
    ]);
  });

  it.each([
    [CSV_TRAPS.line76, 'UpcDescription'],
    [CSV_TRAPS.line86, 'CategoryCode'],
    [CSV_TRAPS.line91, 'SubCategoryCode'],
  ])('rejects the missing field of line $line', (row, field) => {
    expect(codes(row)).toEqual([['CAMPO_OBLIGATORIO', field]]);
  });

  it('requires the audit users too (B-07)', () => {
    expect(codes(withValues(CSV_TRAPS.line3, { 7: ' ', 8: '' }))).toEqual([
      ['CAMPO_OBLIGATORIO', 'AddedBy'],
      ['CAMPO_OBLIGATORIO', 'ModifiedBy'],
    ]);
  });

  it('reports an empty UPC as missing, not as a bad format', () => {
    expect(codes(withValues(CSV_TRAPS.line3, { 2: '' }))).toEqual([
      ['CAMPO_OBLIGATORIO', 'UpcCode'],
    ]);
  });

  it('rejects values longer than their column with LONGITUD_INVALIDA (B-07)', () => {
    const row = withValues(CSV_TRAPS.line3, {
      1: 'x'.repeat(256),
      3: 'C'.repeat(21),
      7: 'u'.repeat(255),
    });

    expect(codes(row)).toEqual([
      ['LONGITUD_INVALIDA', 'UpcDescription'],
      ['LONGITUD_INVALIDA', 'CategoryCode'],
      ['LONGITUD_INVALIDA', 'AddedBy'],
    ]);
    expect(rejected(row).errors[0]?.message).toBe(
      'La descripción no puede tener más de 255 caracteres.',
    );
  });

  it('counts characters, not UTF-16 units, against the column length', () => {
    expect(
      checkRow(withValues(CSV_TRAPS.line3, { 1: '🥛'.repeat(255) })).status,
    ).toBe('valid');
  });

  it('rejects a date that does not exist instead of moving it (line 101)', () => {
    expect(rejected(CSV_TRAPS.line101).errors).toEqual([
      {
        code: 'FECHA_INVALIDA',
        field: 'DateAdded',
        message: 'La fecha de alta 2026-02-30T10:00:00Z no existe.',
      },
    ]);
  });

  it('rejects another date format without interpreting it (line 106)', () => {
    expect(rejected(CSV_TRAPS.line106).errors).toEqual([
      {
        code: 'FECHA_INVALIDA',
        field: 'DateAdded',
        message: 'La fecha de alta no tiene el formato YYYY-MM-DDTHH:mm:ssZ.',
      },
    ]);
  });

  it('rejects a modification before the creation (line 111)', () => {
    expect(rejected(CSV_TRAPS.line111).errors).toEqual([
      {
        code: 'FECHAS_INCONSISTENTES',
        field: 'UpdatedDate',
        message:
          'La fecha de modificación (2026-01-05T09:00:00Z) es anterior a la fecha de alta (2026-06-20T10:00:00Z).',
      },
    ]);
  });

  it('rejects a row with 10 columns without reading its values (line 116)', () => {
    expect(rejected(CSV_TRAPS.line116)).toEqual({
      line: 116,
      sourceId: '118',
      upcCode: null,
      errors: [
        {
          code: 'FILA_MAL_FORMADA',
          message:
            'Tiene 10 columnas; se esperan 9. Revisa si algún valor tiene una coma sin comillas.',
        },
      ],
    });
  });

  it('collects every error of the row, not only the first', () => {
    const row = withValues(CSV_TRAPS.line3, {
      1: '',
      2: '600133890832',
      5: '2026-02-30T10:00:00Z',
      6: 'ayer',
    });

    expect(codes(row)).toEqual([
      ['CAMPO_OBLIGATORIO', 'UpcDescription'],
      ['UPC_DIGITO_VERIFICADOR', 'UpcCode'],
      ['FECHA_INVALIDA', 'DateAdded'],
      ['FECHA_INVALIDA', 'UpdatedDate'],
    ]);
  });

  it('drops the warnings of a rejected row', () => {
    expect(
      checkRow(withValues(CSV_TRAPS.line62, { 1: '' })),
    ).not.toHaveProperty('row.warnings');
  });
});

describe('toSourceId', () => {
  it.each([
    ['50', 50],
    ['2147483647', 2147483647],
    ['2147483648', null],
    ['050', null],
    ['0', null],
    ['', null],
    ['1e3', null],
  ])('reads %p as %p', (text, expected) => {
    expect(toSourceId(text)).toBe(expected);
  });
});

describe('headerProblem', () => {
  it('accepts the header of the file, ignoring spaces around the names', () => {
    expect(headerProblem(SOURCE_COLUMNS.map((name) => ` ${name}`))).toBeNull();
  });

  it.each([
    [[]],
    [SOURCE_COLUMNS.slice(0, 8)],
    [[...SOURCE_COLUMNS].reverse()],
    [SOURCE_COLUMNS.map((name) => name.toLowerCase())],
  ])('rejects the header %p before loading anything', (header) => {
    expect(headerProblem(header)).toBe(
      'El encabezado del archivo no es el esperado. Se espera: Id,UpcDescription,UpcCode,CategoryCode,SubCategoryCode,DateAdded,UpdatedDate,AddedBy,ModifiedBy. No se cargó nada.',
    );
  });
});

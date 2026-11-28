import { CSV_TRAPS, validMilkRows } from './csv-traps.fixture';
import { type SourceRow } from './import-row';
import { planImport } from './import-plan.rules';

const TRAPS: readonly SourceRow[] = Object.values(CSV_TRAPS);
const MORE_MILK = validMilkRows(9, 200);

function lines(rows: readonly { line: number }[]): number[] {
  return rows.map((row) => row.line);
}

function reuse(row: SourceRow, line: number): SourceRow {
  const values = [...CSV_TRAPS.line3.values];
  values[2] = row.values[2] ?? '';
  return { line, values };
}

describe('planImport', () => {
  const plan = planImport([...MORE_MILK, ...TRAPS].reverse());

  it('accounts for every row: read = loaded + omitted + rejected', () => {
    expect(plan.read).toBe(32);
    expect(
      plan.loaded.length + plan.omitted.length + plan.rejected.length,
    ).toBe(plan.read);
  });

  it('rejects exactly the 13 trap lines of the analysis, in file order', () => {
    expect(lines(plan.rejected)).toEqual([
      11, 32, 39, 45, 49, 76, 81, 86, 91, 101, 106, 111, 116,
    ]);
    expect(
      plan.rejected.map((row) => row.errors.map((issue) => issue.code)),
    ).toEqual([
      ['UPC_DUPLICADO'],
      ['UPC_FORMATO_INVALIDO'],
      ['UPC_FORMATO_INVALIDO'],
      ['UPC_FORMATO_INVALIDO'],
      ['UPC_DIGITO_VERIFICADOR'],
      ['CAMPO_OBLIGATORIO'],
      ['SUBCATEGORIA_NO_PERTENECE'],
      ['CAMPO_OBLIGATORIO'],
      ['CAMPO_OBLIGATORIO'],
      ['FECHA_INVALIDA'],
      ['FECHA_INVALIDA'],
      ['FECHAS_INCONSISTENTES'],
      ['FILA_MAL_FORMADA'],
    ]);
  });

  it('omits the identical copy of line 3 (line 17)', () => {
    expect(plan.omitted).toEqual([
      {
        line: 17,
        sourceId: '2',
        upcCode: '778100434956',
        duplicateOf: 3,
        reason: {
          code: 'DUPLICADO_IDENTICO',
          field: 'UpcCode',
          message: 'Idéntica a la línea 3; no se pierde información.',
        },
      },
    ]);
  });

  it('counts the majority before removing duplicates (line 81: 11 against 1)', () => {
    expect(plan.rejected.find((row) => row.line === 81)?.errors).toEqual([
      {
        code: 'SUBCATEGORIA_NO_PERTENECE',
        field: 'SubCategoryCode',
        message: 'La subcategoría LAC-LEC pertenece a LAC (11 filas contra 1).',
      },
    ]);
  });

  it('points the 11-digit UPC to the loaded code it would become (line 32)', () => {
    expect(plan.rejected.find((row) => row.line === 32)?.errors).toEqual([
      {
        code: 'UPC_FORMATO_INVALIDO',
        field: 'UpcCode',
        message:
          'Tiene 11 dígitos. Con un cero a la izquierda sería 010433218194, que ya existe (línea 24, Id 102).',
        suggestion: '010433218194',
      },
    ]);
  });

  it('keeps the plain suggestion when no loaded row has that code', () => {
    const [row] = planImport([CSV_TRAPS.line32]).rejected;

    expect(row?.errors[0]?.message).toBe(
      'Tiene 11 dígitos. Con un cero a la izquierda sería 010433218194.',
    );
  });

  it('loads the rest with the 3 warnings of the analysis (lines 54, 62 and 96)', () => {
    expect(lines(plan.loaded)).toEqual([
      3,
      10,
      24,
      54,
      59,
      62,
      67,
      72,
      96,
      ...lines(MORE_MILK),
    ]);
    expect(
      plan.loaded
        .filter((row) => row.warnings.length > 0)
        .map((row) => [row.line, row.warnings.map((issue) => issue.code)]),
    ).toEqual([
      [54, ['UPC_CON_ESPACIOS']],
      [62, ['CODIGO_EN_MINUSCULAS']],
      [96, ['ID_ORIGEN_REPETIDO']],
    ]);
  });

  it('builds the catalog only from loaded rows', () => {
    expect(plan.categories).toEqual(['BEB', 'LAC', 'PAN', 'SNK']);
    expect(plan.subcategories).toEqual([
      { code: 'BEB-AGU', categoryCode: 'BEB' },
      { code: 'BEB-ENE', categoryCode: 'BEB' },
      { code: 'BEB-JUG', categoryCode: 'BEB' },
      { code: 'LAC-LEC', categoryCode: 'LAC' },
      { code: 'LAC-YOG', categoryCode: 'LAC' },
      { code: 'PAN-MOL', categoryCode: 'PAN' },
      { code: 'SNK-GAL', categoryCode: 'SNK' },
    ]);
  });

  it.each([
    ['an invalid row', CSV_TRAPS.line101],
    ['a row rejected by the majority', CSV_TRAPS.line81],
  ])('does not let %s take the UPC', (_name, rejectedRow) => {
    const later = reuse(rejectedRow, 130);

    const result = planImport([
      ...MORE_MILK,
      CSV_TRAPS.line3,
      rejectedRow,
      later,
    ]);

    expect(lines(result.rejected)).toEqual([rejectedRow.line]);
    expect(lines(result.loaded)).toContain(130);
  });

  it('returns an empty plan for a file without rows', () => {
    expect(planImport([])).toEqual({
      read: 0,
      loaded: [],
      omitted: [],
      rejected: [],
      categories: [],
      subcategories: [],
    });
  });
});

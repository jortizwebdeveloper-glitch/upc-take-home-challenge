import { CSV_TRAPS } from './csv-traps.fixture';
import {
  type Candidate,
  conflictIssue,
  identicalIssue,
  repeatedSourceIdWarnings,
  sameProduct,
  splitDuplicates,
} from './duplicates.rules';
import { type SourceRow } from './import-row';
import { checkRow } from './row.rules';

function candidate(row: SourceRow): Candidate {
  const checked = checkRow(row);
  if (checked.status !== 'valid') {
    throw new Error(`Expected line ${row.line} to be valid`);
  }
  return checked.row;
}

describe('duplicates', () => {
  const line3 = candidate(CSV_TRAPS.line3);
  const line10 = candidate(CSV_TRAPS.line10);
  const line11 = candidate(CSV_TRAPS.line11);
  const line17 = candidate(CSV_TRAPS.line17);

  it('omits the identical copy and keeps the first one (line 17 = line 3)', () => {
    const split = splitDuplicates([line3, line17]);

    expect(split.unique).toEqual([line3]);
    expect(split.identical).toEqual([{ row: line17, of: line3 }]);
    expect(split.conflicts).toEqual([]);
    expect(identicalIssue(line3)).toEqual({
      code: 'DUPLICADO_IDENTICO',
      field: 'UpcCode',
      message: 'Idéntica a la línea 3; no se pierde información.',
    });
  });

  it('rejects the same UPC with other data, pointing to the first (line 11 vs Id 9)', () => {
    const split = splitDuplicates([line10, line11]);

    expect(split.unique).toEqual([line10]);
    expect(split.conflicts).toEqual([{ row: line11, of: line10 }]);
    expect(conflictIssue(line10).message).toBe(
      'El código ya entró en una fila anterior (línea 10, Id 9) con otros datos.',
    );
  });

  it('compares the 8 normalized fields and ignores the source Id (A-06)', () => {
    const otherId = { ...line3.product, sourceId: 999 };
    expect(sameProduct(line3.product, otherId)).toBe(true);

    for (const change of [
      { upcDescription: 'Leche Entera 1 Litro' },
      { categoryCode: 'BEB' },
      { subcategoryCode: 'LAC-DES' },
      { dateAdded: new Date('2026-01-19T13:52:51Z') },
      { updatedDate: new Date('2026-01-31T14:36:51Z') },
      { addedBy: 'otro' },
      { modifiedBy: 'otro' },
    ]) {
      expect(sameProduct(line3.product, { ...line3.product, ...change })).toBe(
        false,
      );
    }
  });

  it('compares every later row against the first appearance', () => {
    const conflict = {
      ...line17,
      line: 18,
      product: { ...line17.product, addedBy: 'otro' },
    };
    const split = splitDuplicates([line3, conflict, { ...line17, line: 19 }]);

    expect(split.conflicts.map(({ row, of }) => [row.line, of.line])).toEqual([
      [18, 3],
    ]);
    expect(split.identical.map(({ row, of }) => [row.line, of.line])).toEqual([
      [19, 3],
    ]);
  });

  it('warns about a repeated source Id on the later row (line 96 repeats Id 50)', () => {
    const warnings = repeatedSourceIdWarnings([
      candidate(CSV_TRAPS.line59),
      candidate(CSV_TRAPS.line96),
      { line: 120, sourceId: '' },
      { line: 121, sourceId: '' },
    ]);

    expect([...warnings]).toEqual([
      [
        96,
        {
          code: 'ID_ORIGEN_REPETIDO',
          field: 'Id',
          message:
            'El Id 50 ya apareció en la línea 59; el producto se identifica por su código UPC.',
        },
      ],
    ]);
  });
});

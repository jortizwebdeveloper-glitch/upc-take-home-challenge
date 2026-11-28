import { CSV_TRAPS } from './csv-traps.fixture';
import { planImport } from './import-plan.rules';
import { reconcile, subcategoryCodesOf, upcCodesOf } from './reconcile.rules';

const NOTHING = { subcategoryCategories: new Map(), productIds: new Map() };

describe('reconcile', () => {
  const plan = planImport([
    CSV_TRAPS.line3,
    CSV_TRAPS.line10,
    CSV_TRAPS.line24,
    CSV_TRAPS.line32,
  ]);

  it('marks every loaded row as new on an empty database', () => {
    const outcome = reconcile(plan, NOTHING);

    expect(outcome.loaded.map((row) => row.existingProductId)).toEqual([
      null,
      null,
      null,
    ]);
    expect(outcome.rejected.map((row) => row.line)).toEqual([32]);
    expect(outcome.categories).toEqual(['BEB', 'LAC']);
  });

  it('keeps an existing UPC as already there, even if it was deleted (RN-08)', () => {
    const outcome = reconcile(plan, {
      ...NOTHING,
      productIds: new Map([['731135748917', 40]]),
    });

    expect(
      outcome.loaded.map((row) => [row.line, row.existingProductId]),
    ).toEqual([
      [3, null],
      [10, 40],
      [24, null],
    ]);
  });

  it('rejects a row whose subcategory already lives in another category', () => {
    const outcome = reconcile(plan, {
      ...NOTHING,
      subcategoryCategories: new Map([
        ['BEB-JUG', 'LAC'],
        ['LAC-LEC', 'LAC'],
      ]),
    });

    expect(outcome.rejected).toEqual([
      expect.objectContaining({
        line: 10,
        upcCode: '731135748917',
        errors: [
          {
            code: 'SUBCATEGORIA_NO_PERTENECE',
            field: 'SubCategoryCode',
            message:
              'La subcategoría BEB-JUG ya existe en el catálogo dentro de LAC.',
          },
        ],
      }),
      expect.objectContaining({ line: 32 }),
    ]);
    expect(outcome.subcategories).toEqual([
      { code: 'BEB-AGU', categoryCode: 'BEB' },
      { code: 'LAC-LEC', categoryCode: 'LAC' },
    ]);
  });

  it('lists the codes to look up in the database', () => {
    expect(upcCodesOf(plan)).toEqual([
      '778100434956',
      '731135748917',
      '010433218194',
    ]);
    expect(subcategoryCodesOf(plan)).toEqual(['BEB-AGU', 'BEB-JUG', 'LAC-LEC']);
  });
});

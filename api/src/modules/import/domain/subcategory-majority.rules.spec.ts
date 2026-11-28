import {
  type Classification,
  majorityProblem,
  subcategoryVerdicts,
} from './subcategory-majority.rules';

function rows(
  subcategoryCode: string,
  counts: Record<string, number>,
): Classification[] {
  return Object.entries(counts).flatMap(([categoryCode, count]) =>
    Array.from({ length: count }, () => ({ categoryCode, subcategoryCode })),
  );
}

describe('subcategory majority', () => {
  it('assigns LAC-LEC to LAC and rejects the BEB row (line 81, 11 against 1)', () => {
    const verdicts = subcategoryVerdicts(rows('LAC-LEC', { LAC: 11, BEB: 1 }));

    expect(
      majorityProblem(
        { categoryCode: 'LAC', subcategoryCode: 'LAC-LEC' },
        verdicts,
      ),
    ).toBeNull();
    expect(
      majorityProblem(
        { categoryCode: 'BEB', subcategoryCode: 'LAC-LEC' },
        verdicts,
      ),
    ).toEqual({
      code: 'SUBCATEGORIA_NO_PERTENECE',
      field: 'SubCategoryCode',
      message: 'La subcategoría LAC-LEC pertenece a LAC (11 filas contra 1).',
    });
  });

  it('decides each subcategory on its own', () => {
    const verdicts = subcategoryVerdicts([
      ...rows('LAC-LEC', { LAC: 2 }),
      ...rows('BEB-AGU', { BEB: 3 }),
    ]);

    expect([...verdicts.keys()]).toEqual(['LAC-LEC', 'BEB-AGU']);
    expect(verdicts.get('BEB-AGU')).toMatchObject({
      kind: 'majority',
      categoryCode: 'BEB',
    });
  });

  it('uses the largest group when there are more than two categories', () => {
    const verdicts = subcategoryVerdicts(
      rows('SNK-GAL', { SNK: 3, PAN: 2, LAC: 1 }),
    );

    expect(
      majorityProblem(
        { categoryCode: 'PAN', subcategoryCode: 'SNK-GAL' },
        verdicts,
      )?.message,
    ).toBe('La subcategoría SNK-GAL pertenece a SNK (3 filas contra 2).');
  });

  it('rejects every row of a tie instead of guessing (A-03)', () => {
    const verdicts = subcategoryVerdicts(
      rows('LAC-LEC', { LAC: 2, BEB: 2, SNK: 1 }),
    );
    const message =
      'La subcategoría LAC-LEC aparece en BEB y LAC con 2 filas cada una; no hay mayoría para saber a qué categoría pertenece.';

    for (const categoryCode of ['LAC', 'BEB', 'SNK']) {
      expect(
        majorityProblem({ categoryCode, subcategoryCode: 'LAC-LEC' }, verdicts),
      ).toMatchObject({ code: 'SUBCATEGORIA_NO_PERTENECE', message });
    }
  });

  it('says "1 fila" in a tie of single rows', () => {
    const verdicts = subcategoryVerdicts(rows('PAN-MOL', { PAN: 1, SNK: 1 }));

    expect(
      majorityProblem(
        { categoryCode: 'PAN', subcategoryCode: 'PAN-MOL' },
        verdicts,
      )?.message,
    ).toContain('aparece en PAN y SNK con 1 fila cada una');
  });

  it('refuses a subcategory that was not counted', () => {
    expect(() =>
      majorityProblem(
        { categoryCode: 'LAC', subcategoryCode: 'LAC-LEC' },
        new Map(),
      ),
    ).toThrow();
  });
});

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ImportFileError } from '../domain/csv-source';
import { planImport } from '../domain/import-plan.rules';
import { SOURCE_COLUMNS } from '../domain/import-row';
import { CsvParseSource } from './csv-parse.source';

const CSV = readFileSync(
  join(__dirname, '..', '..', '..', '..', '..', 'data', 'productos.csv'),
  'utf8',
);

describe('CsvParseSource', () => {
  const source = new CsvParseSource();

  describe('with the real CSV', () => {
    const { header, records } = source.read(CSV);

    it('reads the header and the 120 rows with their file line', () => {
      expect(header).toEqual(SOURCE_COLUMNS);
      expect(records).toHaveLength(120);
      expect(records[0]?.line).toBe(2);
      expect(records.at(-1)?.line).toBe(121);
    });

    it('reads quoted commas and escaped quotes (lines 67 and 72)', () => {
      const byLine = new Map(records.map((record) => [record.line, record]));

      expect(byLine.get(67)?.values[1]).toBe(
        'Galletas de Avena, Pasas y Miel 300g',
      );
      expect(byLine.get(72)?.values[1]).toBe('Agua "Premium" Alcalina 600ml');
      expect(byLine.get(72)?.raw).toBe(
        '110,"Agua ""Premium"" Alcalina 600ml",525534192835,BEB,BEB-AGU,2026-03-10T15:20:00Z,2026-04-02T18:45:00Z,acastro,acastro',
      );
    });

    it('keeps the row with 10 columns instead of aborting (line 116)', () => {
      expect(
        records.find((record) => record.line === 116)?.values,
      ).toHaveLength(10);
    });

    it('gives the acceptance result of the analysis: 106 / 1 / 13', () => {
      const plan = planImport(records);

      expect({
        read: plan.read,
        loaded: plan.loaded.length,
        omitted: plan.omitted.length,
        rejected: plan.rejected.length,
        warnings: plan.loaded.filter((row) => row.warnings.length > 0).length,
        categories: plan.categories.length,
        subcategories: plan.subcategories.length,
      }).toEqual({
        read: 120,
        loaded: 106,
        omitted: 1,
        rejected: 13,
        warnings: 3,
        categories: 5,
        subcategories: 17,
      });
    });
  });

  it('numbers a multi-line record by its first line and skips empty lines', () => {
    const { records } = source.read('Id,A\n1,"x\ny"\n\n2,b\n3,c');

    expect(records.map(({ line, raw }) => [line, raw])).toEqual([
      [2, '1,"x\ny"'],
      [5, '2,b'],
      [6, '3,c'],
    ]);
  });

  it('removes the BOM and reads CRLF line endings', () => {
    const { header, records } = source.read('\uFEFFId,A\r\n1,a\r\n2,b\r\n');

    expect(header).toEqual(['Id', 'A']);
    expect(records.map(({ line, values, raw }) => [line, values, raw])).toEqual(
      [
        [2, ['1', 'a'], '1,a'],
        [3, ['2', 'b'], '2,b'],
      ],
    );
  });

  it('returns no header for an empty file', () => {
    expect(source.read('')).toEqual({ header: [], records: [] });
  });

  it('turns an unclosed quote into an ImportFileError', () => {
    expect(() => source.read('Id,A\n1,"abierta\n')).toThrow(ImportFileError);
  });
});

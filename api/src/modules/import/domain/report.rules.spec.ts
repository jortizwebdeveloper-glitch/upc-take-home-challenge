import { CSV_TRAPS } from './csv-traps.fixture';
import { type CsvRecord } from './csv-source';
import { planImport } from './import-plan.rules';
import { reconcile } from './reconcile.rules';
import { buildReport, importRows } from './report.rules';

const ROWS = [
  CSV_TRAPS.line3,
  CSV_TRAPS.line17,
  CSV_TRAPS.line32,
  CSV_TRAPS.line54,
  CSV_TRAPS.line116,
];
const RECORDS: CsvRecord[] = ROWS.map((row) => ({
  ...row,
  raw: row.values.join(','),
}));

describe('report', () => {
  const outcome = reconcile(planImport(ROWS), {
    subcategoryCategories: new Map(),
    productIds: new Map([['778100434956', 12]]),
  });

  it('builds the report of the analysis with new and existing counts', () => {
    expect(buildReport(outcome, 2)).toEqual({
      resumen: {
        filasLeidas: 5,
        cargadas: 2,
        nuevas: 1,
        yaExistian: 1,
        omitidas: 1,
        rechazadas: 2,
        conAdvertencias: 1,
        categorias: 2,
        subcategorias: 2,
        usuarios: 2,
      },
      rechazadas: [
        {
          linea: 32,
          idOrigen: '103',
          upc: '10433218194',
          errores: [
            {
              codigo: 'UPC_FORMATO_INVALIDO',
              campo: 'UpcCode',
              mensaje:
                'Tiene 11 dígitos. Con un cero a la izquierda sería 010433218194.',
            },
          ],
        },
        {
          linea: 116,
          idOrigen: '118',
          upc: null,
          errores: [
            {
              codigo: 'FILA_MAL_FORMADA',
              mensaje:
                'Tiene 10 columnas; se esperan 9. Revisa si algún valor tiene una coma sin comillas.',
            },
          ],
        },
      ],
      omitidas: [
        {
          linea: 17,
          idOrigen: '2',
          codigo: 'DUPLICADO_IDENTICO',
          mensaje: 'Idéntica a la línea 3; no se pierde información.',
        },
      ],
      advertencias: [
        {
          linea: 54,
          idOrigen: '107',
          codigo: 'UPC_CON_ESPACIOS',
          campo: 'UpcCode',
          accion: 'Se quitaron los espacios alrededor del código.',
        },
      ],
    });
  });

  it('keeps one stored row per line, with its raw text and its product', () => {
    expect(
      importRows(outcome, RECORDS, new Map([['863794026546', 30]])).map(
        ({ line, result, productId, issues }) => [
          line,
          result,
          productId,
          issues.length,
        ],
      ),
    ).toEqual([
      [3, 'cargada', 12, 0],
      [17, 'omitida', null, 1],
      [32, 'rechazada', null, 1],
      [54, 'cargada', 30, 1],
      [116, 'rechazada', null, 1],
    ]);
    expect(
      importRows(outcome, RECORDS, new Map([['863794026546', 30]]))[0]?.raw,
    ).toBe(CSV_TRAPS.line3.values.join(','));
  });

  it('refuses to lose a row: every line needs a result and every loaded row a product', () => {
    expect(() =>
      importRows(
        outcome,
        [...RECORDS, { line: 200, values: [], raw: '' }],
        new Map([['863794026546', 30]]),
      ),
    ).toThrow('Line 200 has no result');
    expect(() => importRows(outcome, RECORDS, new Map())).toThrow(
      'No product id for line 54',
    );
  });
});

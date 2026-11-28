import { normalizeCatalogCode } from './catalog-code.rules';

describe('normalizeCatalogCode', () => {
  it.each([
    ['BEB', 'BEB'],
    ['lac', 'LAC'],
    ['lac-yog', 'LAC-YOG'],
    ['  Snk-Pap \t', 'SNK-PAP'],
    ['   ', ''],
  ])('turns "%s" into "%s"', (raw, expected) => {
    expect(normalizeCatalogCode(raw)).toBe(expected);
  });
});

import { normalizeUsername } from './username.rules';

describe('normalizeUsername', () => {
  it.each([
    ['admin@prueba.local', 'admin@prueba.local'],
    ['Admin@Prueba.Local', 'admin@prueba.local'],
    ['  manager@prueba.local\t', 'manager@prueba.local'],
    ['   ', ''],
  ])('turns "%s" into "%s"', (raw, expected) => {
    expect(normalizeUsername(raw)).toBe(expected);
  });
});

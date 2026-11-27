import { generateToken, sha256 } from './crypto';

describe('sha256', () => {
  it.each([
    ['', 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'],
    ['abc', 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'],
  ])('matches the standard test vector for "%s"', (input, expected) => {
    expect(sha256(input)).toBe(expected);
  });

  it('gives the same hash for a string and its UTF-8 buffer', () => {
    const text = 'Línea 1;Descripción con ñ';

    expect(sha256(Buffer.from(text, 'utf8'))).toBe(sha256(text));
  });
});

describe('generateToken', () => {
  it('returns 32 random bytes encoded as base64url', () => {
    const token = generateToken();

    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(Buffer.from(token, 'base64url')).toHaveLength(32);
  });

  it('does not repeat tokens', () => {
    const tokens = new Set(Array.from({ length: 1000 }, generateToken));

    expect(tokens.size).toBe(1000);
  });
});

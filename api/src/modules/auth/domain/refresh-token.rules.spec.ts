import {
  isExpired,
  isWellFormedRefreshToken,
  refreshExpiry,
} from './refresh-token.rules';

describe('isWellFormedRefreshToken', () => {
  it('accepts 43 base64url characters (32 random bytes)', () => {
    expect(isWellFormedRefreshToken('A'.repeat(42) + '_')).toBe(true);
  });

  it.each([
    undefined,
    null,
    42,
    '',
    'A'.repeat(42),
    'A'.repeat(44),
    `${'A'.repeat(42)}=`,
    `${'A'.repeat(42)}+`,
  ])('rejects %p', (value) => {
    expect(isWellFormedRefreshToken(value)).toBe(false);
  });
});

describe('refreshExpiry', () => {
  it('adds whole days to the issue time', () => {
    expect(
      refreshExpiry(new Date('2026-11-27T10:00:00Z'), 7).toISOString(),
    ).toBe('2026-12-04T10:00:00.000Z');
  });
});

describe('isExpired', () => {
  const expiresAt = new Date('2026-12-04T10:00:00Z');

  it('is still valid one millisecond before the expiry', () => {
    expect(isExpired(expiresAt, new Date('2026-12-04T09:59:59.999Z'))).toBe(
      false,
    );
  });

  it('is expired exactly at the expiry', () => {
    expect(isExpired(expiresAt, expiresAt)).toBe(true);
  });
});

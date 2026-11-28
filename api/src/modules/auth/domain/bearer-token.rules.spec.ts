import { readBearerToken } from './bearer-token.rules';

const TOKEN = 'aaa.bbb.ccc';

describe('readBearerToken', () => {
  it('reads the token from a Bearer header', () => {
    expect(readBearerToken(`Bearer ${TOKEN}`)).toBe(TOKEN);
  });

  it.each([
    undefined,
    '',
    TOKEN,
    `bearer ${TOKEN}`,
    `Basic ${TOKEN}`,
    `Bearer  ${TOKEN}`,
    `Bearer ${TOKEN} extra`,
    'Bearer not-a-jwt',
    'Bearer a.b',
  ])('rejects %p', (header) => {
    expect(readBearerToken(header)).toBeNull();
  });
});

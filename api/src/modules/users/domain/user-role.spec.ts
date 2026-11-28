import { isUserRole, USER_ROLES } from './user-role';

describe('isUserRole', () => {
  it.each(USER_ROLES)('accepts %s', (role) => {
    expect(isUserRole(role)).toBe(true);
  });

  it.each(['root', 'Admin', 'ADMIN', '', ' admin', null, undefined, 1])(
    'rejects %p',
    (value) => {
      expect(isUserRole(value)).toBe(false);
    },
  );
});

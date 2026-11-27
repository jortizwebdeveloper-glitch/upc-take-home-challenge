import { QueryFailedError } from 'typeorm';
import { readConstraintViolation } from './database-errors';

function queryFailed(driverError: object): QueryFailedError {
  return new QueryFailedError(
    'SELECT 1',
    [],
    Object.assign(new Error('x'), driverError),
  );
}

describe('readConstraintViolation', () => {
  it.each(['23505', '23503'])('reads the constraint of a %s error', (code) => {
    expect(
      readConstraintViolation(queryFailed({ code, constraint: 'uq_x' })),
    ).toEqual({ sqlState: code, constraint: 'uq_x' });
  });

  it('ignores other SQL states', () => {
    expect(
      readConstraintViolation(queryFailed({ code: '23514', constraint: 'ck' })),
    ).toBeNull();
  });

  it('ignores a violation without a constraint name', () => {
    expect(readConstraintViolation(queryFailed({ code: '23505' }))).toBeNull();
  });

  it.each([new Error('23505'), { code: '23505', constraint: 'uq_x' }, null])(
    'ignores %p because it is not a QueryFailedError',
    (error) => {
      expect(readConstraintViolation(error)).toBeNull();
    },
  );
});

import { AppException } from '../errors/app.exception';
import { ParseIdPipe } from './parse-id.pipe';

describe('ParseIdPipe', () => {
  const pipe = new ParseIdPipe();

  it.each([
    ['1', 1],
    ['106', 106],
    ['2147483647', 2147483647],
  ])('turns %p into %p', (value, expected) => {
    expect(pipe.transform(value)).toBe(expected);
  });

  it.each(['0', '-1', '01', '1.5', 'abc', '', '1e3', ' 1', '2147483648'])(
    'rejects %p as SOLICITUD_INVALIDA',
    (value) => {
      expect(() => pipe.transform(value)).toThrow(AppException);
    },
  );
});

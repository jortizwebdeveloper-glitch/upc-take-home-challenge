import { applyKeystroke } from './hidden-input';

function typeAll(chunks: string[]): ReturnType<typeof applyKeystroke> {
  let result = applyKeystroke('', '');
  for (const chunk of chunks) {
    result = applyKeystroke(result.value, chunk);
    if (result.status !== 'typing') {
      break;
    }
  }
  return result;
}

describe('applyKeystroke', () => {
  it('accumulates typed characters until Enter', () => {
    expect(typeAll(['A', 'd', 'm', 'i', 'n', '\r'])).toEqual({
      value: 'Admin',
      status: 'submitted',
    });
  });

  it('accepts a line feed as Enter', () => {
    expect(typeAll(['clave', '\n'])).toEqual({
      value: 'clave',
      status: 'submitted',
    });
  });

  it('handles pasted text ending with Enter in a single chunk', () => {
    expect(typeAll(['Admin123!\r'])).toEqual({
      value: 'Admin123!',
      status: 'submitted',
    });
  });

  it('ignores whatever comes after Enter in the same chunk', () => {
    expect(typeAll(['uno\rdos'])).toEqual({
      value: 'uno',
      status: 'submitted',
    });
  });

  it.each(['\u007f', '\b'])('deletes the last character with %p', (key) => {
    expect(typeAll(['abc', key, '\r'])).toEqual({
      value: 'ab',
      status: 'submitted',
    });
  });

  it('deletes a whole emoji, not half of it', () => {
    expect(typeAll(['a🔑', '\u007f', '\r'])).toEqual({
      value: 'a',
      status: 'submitted',
    });
  });

  it('ignores backspace on an empty value', () => {
    expect(typeAll(['\u007f', 'x', '\r'])).toEqual({
      value: 'x',
      status: 'submitted',
    });
  });

  it('cancels with Ctrl+C and forgets what was typed', () => {
    expect(typeAll(['secreto', '\u0003'])).toEqual({
      value: '',
      status: 'cancelled',
    });
  });

  it('cancels with Ctrl+D only when nothing was typed', () => {
    expect(typeAll(['\u0004'])).toEqual({ value: '', status: 'cancelled' });
    expect(typeAll(['ab', '\u0004', 'c', '\r'])).toEqual({
      value: 'abc',
      status: 'submitted',
    });
  });

  it('ignores arrow keys and other escape sequences', () => {
    expect(typeAll(['ab', '\u001b[D', '\u001b[A', 'c', '\r'])).toEqual({
      value: 'abc',
      status: 'submitted',
    });
  });

  it('ignores other control characters such as tab', () => {
    expect(typeAll(['a\tb', '\r'])).toEqual({
      value: 'ab',
      status: 'submitted',
    });
  });

  it('keeps spaces and accented letters', () => {
    expect(typeAll(['mi contraseña', '\r'])).toEqual({
      value: 'mi contraseña',
      status: 'submitted',
    });
  });
});

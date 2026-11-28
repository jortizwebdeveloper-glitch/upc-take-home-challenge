import { createInterface } from 'node:readline';

const ENTER = new Set(['\r', '\n']);
const BACKSPACE = new Set(['\u007f', '\b']);
const CTRL_C = '\u0003';
const CTRL_D = '\u0004';
const ESCAPE = '\u001b';

export type KeystrokeStatus = 'typing' | 'submitted' | 'cancelled';

export interface KeystrokeResult {
  readonly value: string;
  readonly status: KeystrokeStatus;
}

export function applyKeystroke(value: string, chunk: string): KeystrokeResult {
  if (chunk.startsWith(ESCAPE)) {
    return { value, status: 'typing' };
  }

  let current = [...value];
  for (const character of chunk) {
    if (ENTER.has(character)) {
      return { value: current.join(''), status: 'submitted' };
    }
    if (
      character === CTRL_C ||
      (character === CTRL_D && current.length === 0)
    ) {
      return { value: '', status: 'cancelled' };
    }
    if (BACKSPACE.has(character)) {
      current = current.slice(0, -1);
    } else if (character >= ' ') {
      current.push(character);
    }
  }

  return { value: current.join(''), status: 'typing' };
}

export class InputCancelledError extends Error {
  constructor() {
    super('Operación cancelada.');
  }
}

export interface SecretReader {
  read(prompt: string): Promise<string>;
  close(): void;
}

function readHiddenFromTerminal(
  input: NodeJS.ReadStream,
  output: NodeJS.WriteStream,
  prompt: string,
): Promise<string> {
  return new Promise((resolve, reject) => {
    let value = '';
    output.write(prompt);
    input.setRawMode(true);
    input.setEncoding('utf8');
    input.resume();

    const finish = (): void => {
      input.setRawMode(false);
      input.pause();
      input.off('data', onData);
      output.write('\n');
    };

    const onData = (chunk: string): void => {
      const result = applyKeystroke(value, chunk);
      value = result.value;
      if (result.status === 'submitted') {
        finish();
        resolve(value);
      } else if (result.status === 'cancelled') {
        finish();
        reject(new InputCancelledError());
      }
    };

    input.on('data', onData);
  });
}

function createLineReader(input: NodeJS.ReadStream): SecretReader {
  const lines = createInterface({ input, terminal: false });
  const iterator = lines[Symbol.asyncIterator]();

  return {
    async read(): Promise<string> {
      const next = await iterator.next();
      if (next.done) {
        throw new InputCancelledError();
      }
      return next.value;
    },
    close: () => lines.close(),
  };
}

export function createSecretReader(
  input: NodeJS.ReadStream = process.stdin,
  output: NodeJS.WriteStream = process.stdout,
): SecretReader {
  if (!input.isTTY) {
    return createLineReader(input);
  }

  return {
    read: (prompt) => readHiddenFromTerminal(input, output, prompt),
    close: () => undefined,
  };
}

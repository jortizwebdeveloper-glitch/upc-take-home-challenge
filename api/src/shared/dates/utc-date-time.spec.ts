import {
  formatUtcDateTime,
  matchesUtcDateTimeFormat,
  parseUtcDateTime,
} from './utc-date-time';

describe('parseUtcDateTime', () => {
  it('parses a valid UTC date time', () => {
    expect(parseUtcDateTime('2026-03-15T10:30:45Z')?.getTime()).toBe(
      Date.UTC(2026, 2, 15, 10, 30, 45),
    );
  });

  it.each([
    '2024-02-29T00:00:00Z',
    '2026-12-31T23:59:59Z',
    '2026-01-01T00:00:00Z',
  ])('accepts the existing date %s', (text) => {
    expect(parseUtcDateTime(text)).not.toBeNull();
  });

  it('keeps years below 100 instead of moving them to the 1900s', () => {
    expect(parseUtcDateTime('0050-06-01T00:00:00Z')?.getUTCFullYear()).toBe(50);
  });

  it.each([
    ['2026-02-30T10:00:00Z', 'a day that does not exist (CSV line 101)'],
    ['2025-02-29T10:00:00Z', 'February 29 in a non leap year'],
    ['2026-04-31T10:00:00Z', 'day 31 in a 30 day month'],
    ['2026-13-01T10:00:00Z', 'month 13'],
    ['2026-00-10T10:00:00Z', 'month 0'],
    ['2026-03-00T10:00:00Z', 'day 0'],
    ['2026-03-15T24:00:00Z', 'hour 24'],
    ['2026-03-15T10:60:00Z', 'minute 60'],
    ['2026-03-15T23:59:60Z', 'second 60'],
  ])('rejects %s: %s', (text) => {
    expect(parseUtcDateTime(text)).toBeNull();
  });

  it.each([
    ['15/03/2026 10:00', 'another format without time zone (CSV line 106)'],
    ['2026-03-15T10:30:45', 'missing Z'],
    ['2026-03-15T10:30:45+00:00', 'offset instead of Z'],
    ['2026-03-15T10:30:45.000Z', 'milliseconds'],
    ['2026-03-15 10:30:45Z', 'space instead of T'],
    ['2026-03-15t10:30:45z', 'lowercase separators'],
    [' 2026-03-15T10:30:45Z', 'leading space'],
    ['2026-03-15T10:30:45Z ', 'trailing space'],
    ['2026-3-15T10:30:45Z', 'month without zero padding'],
    ['2026-03-15', 'date only'],
    ['', 'empty text'],
  ])('rejects %s: %s', (text) => {
    expect(parseUtcDateTime(text)).toBeNull();
  });
});

describe('formatUtcDateTime', () => {
  it('formats without milliseconds', () => {
    expect(formatUtcDateTime(new Date(Date.UTC(2026, 2, 15, 10, 30, 45)))).toBe(
      '2026-03-15T10:30:45Z',
    );
  });

  it('truncates milliseconds instead of rounding them', () => {
    expect(
      formatUtcDateTime(new Date(Date.UTC(2026, 2, 15, 10, 30, 45, 999))),
    ).toBe('2026-03-15T10:30:45Z');
  });

  it('pads years below 1000 to four digits', () => {
    const date = new Date(0);
    date.setUTCFullYear(50, 5, 1);

    expect(formatUtcDateTime(date)).toBe('0050-06-01T00:00:00Z');
  });

  it('round trips with parseUtcDateTime', () => {
    const text = '2026-11-27T21:38:40Z';
    const parsed = parseUtcDateTime(text);

    expect(parsed).not.toBeNull();
    expect(formatUtcDateTime(parsed as Date)).toBe(text);
  });
});

describe('matchesUtcDateTimeFormat', () => {
  it('tells the format apart from the existence of the date', () => {
    expect(matchesUtcDateTimeFormat('2026-02-30T10:00:00Z')).toBe(true);
    expect(parseUtcDateTime('2026-02-30T10:00:00Z')).toBeNull();
  });

  it.each([
    '15/03/2026 10:00',
    '2026-03-15T10:00:00',
    '2026-03-15T10:00:00.000Z',
    '',
  ])('rejects the format of %p', (text) => {
    expect(matchesUtcDateTimeFormat(text)).toBe(false);
  });
});

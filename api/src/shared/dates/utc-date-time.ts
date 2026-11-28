const UTC_DATE_TIME = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})Z$/;

type DateTimeParts = [number, number, number, number, number, number];

export function matchesUtcDateTimeFormat(text: string): boolean {
  return UTC_DATE_TIME.test(text);
}

export function formatUtcDateTime(date: Date): string {
  return date.toISOString().replace(/\.\d{3}Z$/, 'Z');
}

export function parseUtcDateTime(text: string): Date | null {
  const match = UTC_DATE_TIME.exec(text);
  if (match === null) {
    return null;
  }

  const [year, month, day, hours, minutes, seconds] = match
    .slice(1)
    .map(Number) as DateTimeParts;

  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  date.setUTCHours(hours, minutes, seconds, 0);

  return formatUtcDateTime(date) === text ? date : null;
}

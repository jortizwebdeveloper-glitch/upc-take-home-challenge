export function formatDateTime(iso: string): string {
  return iso.replace("T", " ").replace(/:\d{2}Z$/, " UTC");
}

import { type DataSource } from 'typeorm';

interface ResetOptions {
  readonly keep?: readonly string[];
}

export async function resetDatabase(
  dataSource: DataSource,
  { keep = [] }: ResetOptions = {},
): Promise<void> {
  const tables = dataSource.entityMetadatas
    .map((metadata) => metadata.tableName)
    .filter((table) => !keep.includes(table))
    .map((table) => `"${table}"`)
    .join(', ');

  if (tables.length === 0) {
    return;
  }

  await dataSource.query(`TRUNCATE ${tables} RESTART IDENTITY CASCADE`);
}

import { type DataSource } from 'typeorm';

export async function resetDatabase(dataSource: DataSource): Promise<void> {
  const tables = dataSource.entityMetadatas
    .map((metadata) => `"${metadata.tableName}"`)
    .join(', ');

  if (tables.length === 0) {
    return;
  }

  await dataSource.query(`TRUNCATE ${tables} RESTART IDENTITY CASCADE`);
}

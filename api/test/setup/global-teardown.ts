import { stopPostgres } from './postgres-container';

export default async function globalTeardown(): Promise<void> {
  await stopPostgres();
}

/**
 * JavaLab's saved-format migrations. `MIGRATIONS[i]` goes from v(i) to v(i + 1); the platform runs
 * the chain. Migrations work on raw JSON only. Add a step here (and bump nothing else) whenever
 * the saved format changes.
 */
import { assertChain, runMigrations, type Migration, type MigrateResult } from '@repo/platform';

export const MIGRATIONS: readonly Migration[] = [
  {
    from: 0,
    to: 1,
    description: 'first versioned JavaLab workspace',
    up: (doc) => ({ ...doc, schemaVersion: 1 }),
  },
];

export const CURRENT_SCHEMA_VERSION = MIGRATIONS.length;
assertChain(MIGRATIONS, CURRENT_SCHEMA_VERSION);

export function migrateWorkspaceDoc(doc: unknown): MigrateResult {
  return runMigrations(doc, MIGRATIONS, { appName: 'JavaLab' });
}

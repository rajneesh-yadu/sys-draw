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
  {
    // Boards may now carry `lastTrace` / `lastTests`. Nothing to convert (both optional), but the
    // bump makes an older JavaLab refuse a v2 workspace with a clear "saved by a newer JavaLab"
    // message instead of silently dropping those fields on its next save.
    from: 1,
    to: 2,
    description: 'code boards remember their last trace and test results',
    up: (doc) => ({ ...doc, schemaVersion: 2 }),
  },
  {
    // Boards started from an LLD problem carry `problem` (answers, steps, follow-ups, last run).
    // Optional, so nothing converts; the bump protects it from older JavaLabs (see 1 → 2).
    from: 2,
    to: 3,
    description: 'LLD problem boards remember their progress',
    up: (doc) => ({ ...doc, schemaVersion: 3 }),
  },
  {
    // Practice boards (Learn, Predict, Debug, Refactor) carry `practice`; problem boards in
    // Interview mode carry `problem.interview`. Optional, so nothing converts (see 1 → 2).
    from: 3,
    to: 4,
    description: 'practice boards and interview attempts remember their progress',
    up: (doc) => ({ ...doc, schemaVersion: 4 }),
  },
];

export const CURRENT_SCHEMA_VERSION = MIGRATIONS.length;
assertChain(MIGRATIONS, CURRENT_SCHEMA_VERSION);

export function migrateWorkspaceDoc(doc: unknown): MigrateResult {
  return runMigrations(doc, MIGRATIONS, { appName: 'JavaLab' });
}

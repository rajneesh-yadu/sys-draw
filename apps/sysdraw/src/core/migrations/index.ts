/**
 * Versioned migrations for the saved Workspace document.
 * To change a saved type: add `vN-to-vN+1.ts`, append it to MIGRATIONS, bump CURRENT_SCHEMA_VERSION,
 * update the schema, and add a migration test with a vN fixture.
 */
import { assertChain, runMigrations, type MigrateResult, type Migration } from '@repo/platform';
import { v0ToV1 } from './v0-to-v1';
import { v1ToV2 } from './v1-to-v2';

export type { Migration, RawDoc } from './types';
export { MigrationError, getSchemaVersion, type MigrateResult } from '@repo/platform';

/** Ordered, contiguous: MIGRATIONS[i] goes from version i to i + 1. */
export const MIGRATIONS: readonly Migration[] = [v0ToV1, v1ToV2];

export const CURRENT_SCHEMA_VERSION = 2;

/** Throws if the chain is not 0→1→…→latest, one step each. */
export function assertMigrationChain(
  migrations: readonly Migration[] = MIGRATIONS,
  latest: number = CURRENT_SCHEMA_VERSION,
): void {
  assertChain(migrations, latest);
}

/**
 * Bring a raw saved document up to `target` (default: latest). Pure: the input is never mutated.
 * Does not validate the result; use `loadWorkspace` for migrate + validate.
 */
export function migrate(
  doc: unknown,
  options: { migrations?: readonly Migration[]; target?: number } = {},
): MigrateResult {
  const migrations = options.migrations ?? MIGRATIONS;
  return runMigrations(doc, migrations, {
    target: options.target ?? migrations.length,
    appName: 'SysDraw',
  });
}

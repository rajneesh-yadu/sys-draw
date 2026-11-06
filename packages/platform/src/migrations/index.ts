/**
 * Versioned forward migrations for saved JSON documents, shared by every app.
 * An app owns its list (`MIGRATIONS[i]` goes from version i to i + 1) and binds it with
 * `createMigrator`; the platform only runs the chain.
 */

/** A raw saved document: whatever JSON.parse produced, before validation. */
export type RawDoc = Record<string, unknown>;

/**
 * One step from `from` to `from + 1`. `up` receives a deep copy, so it may mutate and return it.
 * Migrations work on raw JSON, never on the current TS types (those change over time).
 */
export interface Migration {
  from: number;
  to: number;
  description: string;
  up: (doc: RawDoc) => RawDoc;
}

export class MigrationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MigrationError';
  }
}

export interface MigrateResult {
  doc: RawDoc;
  fromVersion: number;
  toVersion: number;
  /** Descriptions of the migrations that ran, in order. */
  applied: string[];
}

/** Throws if the chain is not 0→1→…→latest, one step each. */
export function assertChain(migrations: readonly Migration[], latest: number): void {
  if (migrations.length !== latest) {
    throw new MigrationError(
      `Expected ${latest} migrations to reach v${latest}, found ${migrations.length}`,
    );
  }
  migrations.forEach((m, i) => {
    if (m.from !== i || m.to !== i + 1) {
      throw new MigrationError(
        `Migration #${i} must go v${i}→v${i + 1} but goes v${m.from}→v${m.to}`,
      );
    }
  });
}

/** `schemaVersion` of a raw doc; a missing field means v0 (pre-versioned). */
export function getSchemaVersion(doc: unknown): number {
  if (typeof doc !== 'object' || doc === null || Array.isArray(doc)) {
    throw new MigrationError('Saved document must be a JSON object');
  }
  const v = (doc as RawDoc).schemaVersion;
  if (v === undefined) return 0;
  if (typeof v !== 'number' || !Number.isInteger(v) || v < 0) {
    throw new MigrationError(
      `schemaVersion must be a non-negative integer, got ${JSON.stringify(v)}`,
    );
  }
  return v;
}

/**
 * Bring a raw saved document up to `target` (default: the end of the chain). Pure: the input is
 * never mutated. Does not validate the result. `appName` appears in the "newer file" message.
 */
export function runMigrations(
  doc: unknown,
  migrations: readonly Migration[],
  options: { target?: number; appName?: string } = {},
): MigrateResult {
  const target = options.target ?? migrations.length;
  const fromVersion = getSchemaVersion(doc);
  if (fromVersion > target) {
    throw new MigrationError(
      `This file was saved by a newer ${options.appName ?? 'version of this app'} (schema v${fromVersion}); this version reads up to v${target}`,
    );
  }
  let current = structuredClone(doc) as RawDoc;
  const applied: string[] = [];
  for (let v = fromVersion; v < target; v++) {
    const step = migrations[v];
    if (step?.from !== v || step.to !== v + 1) {
      throw new MigrationError(`No migration from v${v} to v${v + 1}`);
    }
    current = step.up(current);
    if (current.schemaVersion !== step.to) {
      throw new MigrationError(
        `Migration v${step.from}→v${step.to} did not set schemaVersion to ${step.to}`,
      );
    }
    applied.push(`v${step.from}→v${step.to}: ${step.description}`);
  }
  return { doc: current, fromVersion, toVersion: target, applied };
}

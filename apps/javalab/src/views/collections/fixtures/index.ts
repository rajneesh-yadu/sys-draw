/**
 * Test fixtures: one small program per renderer (files/demo/*.java) and its trace.json, recorded
 * by the runner with every renderer class as a render hint, so the traces carry real internals.
 * Re-record with the runner on: `node scripts/record-collection-fixtures.mjs` (from apps/javalab).
 */
import { TraceSchema, type Trace } from '@/core';

const raw = import.meta.glob<unknown>('./*/trace.json', { eager: true, import: 'default' });

export const COLLECTION_FIXTURES: Readonly<Record<string, Trace>> = Object.fromEntries(
  Object.entries(raw).map(([path, json]) => [
    path.replace(/^\.\/|\/trace\.json$/g, ''),
    TraceSchema.parse(json),
  ]),
);

export function fixtureTrace(name: string): Trace {
  const t = COLLECTION_FIXTURES[name];
  if (!t) throw new Error(`No collection fixture "${name}"`);
  return t;
}

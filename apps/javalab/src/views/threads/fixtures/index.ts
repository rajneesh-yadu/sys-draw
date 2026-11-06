/**
 * Concurrency lesson fixtures (J13): small programs (files/demo/*.java) and their trace.json,
 * recorded by the runner. Loaded lazily, so the app can offer them as examples without putting
 * the traces in the main bundle. Re-record with the runner on:
 * `node scripts/record-collection-fixtures.mjs --threads` (from apps/javalab).
 */
import { TraceSchema, type Trace } from '@/core';

export type ThreadExampleId =
  'deadlock' | 'lock-ordering' | 'lost-update' | 'check-then-act' | 'producer-consumer';

export interface ThreadExample {
  id: ThreadExampleId;
  title: string;
  /** One line: what to look for in the Threads tab. */
  summary: string;
}

export const THREAD_EXAMPLES: readonly ThreadExample[] = [
  {
    id: 'deadlock',
    title: 'Deadlock: two locks, opposite order',
    summary:
      'Each transfer holds one account and waits for the other: a red cycle, and the program never ends.',
  },
  {
    id: 'lock-ordering',
    title: 'Lock ordering fixes the deadlock',
    summary: 'Both transfers lock the lower account id first: one waits briefly, then both finish.',
  },
  {
    id: 'lost-update',
    title: 'Race: count++ loses updates',
    summary: 'Both workers read count before either writes it back: 4 increments give 2.',
  },
  {
    id: 'check-then-act',
    title: 'Race: check-then-act double booking',
    summary: 'Alice and Bob both see seat A7 free, then both book it.',
  },
  {
    id: 'producer-consumer',
    title: 'wait / notify: producer and consumer',
    summary: 'The consumer WAITs on the buffer until the producer puts an item and notifies it.',
  },
];

const loaders = import.meta.glob<unknown>('./*/trace.json', { import: 'default' });

/** The recorded trace of an example (validated). */
export async function loadThreadExample(id: ThreadExampleId): Promise<Trace> {
  const load = loaders[`./${id}/trace.json`];
  if (!load) throw new Error(`No thread example "${id}"`);
  return TraceSchema.parse(await load());
}

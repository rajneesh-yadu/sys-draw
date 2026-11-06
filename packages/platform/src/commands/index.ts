/**
 * Command bus + undo/redo over Immer patches. An app's store keeps `doc`, `past` and `future`
 * and calls these pure steps: every successful command becomes one history entry (patches +
 * inverse patches), so undo is automatic for any command an app adds.
 */
import { applyPatches, enablePatches, produceWithPatches, type Draft, type Patch } from 'immer';

enablePatches();

export interface HistoryEntry {
  label: string;
  patches: Patch[];
  inverse: Patch[];
}

export type DispatchResult = { ok: true } | { ok: false; reason: string };

/** Throw from a command's apply function to reject it with a readable reason. */
export class CommandError extends Error {
  override name = 'CommandError';
}

export const DEFAULT_HISTORY_LIMIT = 200;

export type ExecuteResult<D> =
  { ok: true; doc: D; entry: HistoryEntry | null } | { ok: false; reason: string };

/**
 * Run `apply` on a draft of `doc`. A `CommandError` becomes `{ ok: false }` (anything else is
 * rethrown); a command that changes nothing returns `entry: null` and the same `doc`.
 */
export function executeCommand<D>(
  doc: D,
  apply: (draft: Draft<D>) => void,
  label: string,
): ExecuteResult<D> {
  let next: D;
  let patches: Patch[];
  let inverse: Patch[];
  try {
    [next, patches, inverse] = produceWithPatches(doc, apply);
  } catch (e) {
    if (!(e instanceof CommandError)) throw e;
    return { ok: false, reason: e.message };
  }
  if (patches.length === 0) return { ok: true, doc, entry: null };
  return { ok: true, doc: next, entry: { label, patches, inverse } };
}

export interface HistoryState<D> {
  doc: D;
  past: HistoryEntry[];
  future: HistoryEntry[];
}

/** Push a new entry: future is cleared, past is capped at `limit`. */
export function pushHistory(
  past: readonly HistoryEntry[],
  entry: HistoryEntry,
  limit = DEFAULT_HISTORY_LIMIT,
): HistoryEntry[] {
  return [...past, entry].slice(-limit);
}

/** One undo step, or null when there is nothing to undo. */
export function undoStep<D>(s: HistoryState<D>): HistoryState<D> | null {
  const entry = s.past[s.past.length - 1];
  if (!entry) return null;
  return {
    doc: applyPatches(s.doc as object, entry.inverse) as D,
    past: s.past.slice(0, -1),
    future: [entry, ...s.future],
  };
}

/** One redo step, or null when there is nothing to redo. */
export function redoStep<D>(
  s: HistoryState<D>,
  limit = DEFAULT_HISTORY_LIMIT,
): HistoryState<D> | null {
  const entry = s.future[0];
  if (!entry) return null;
  return {
    doc: applyPatches(s.doc as object, entry.patches) as D,
    past: pushHistory(s.past, entry, limit),
    future: s.future.slice(1),
  };
}

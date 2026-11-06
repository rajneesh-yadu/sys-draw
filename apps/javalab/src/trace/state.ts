/**
 * State rebuild: the full execution state at any step, from the nearest snapshot plus the diffs
 * after it (diff semantics: core/schemas/trace.ts). Pure; every returned state is immutable.
 */
import type { Frame, HeapObject, Step, ThreadState, Trace, Value } from '@/core';

/** Everything the views draw for one step. */
export interface ExecState {
  /** Step number (0-based). */
  index: number;
  step: Step;
  /** Every object on the heap, including collectable ones. */
  heap: ReadonlyMap<string, HeapObject>;
  /** Stack per thread id, top frame first. */
  stacks: ReadonlyMap<number, readonly Frame[]>;
  threads: readonly ThreadState[];
  /** stdout printed up to and including this step. */
  stdout: string;
  /** Heap ids that no frame, static, pool string, lock or in-flight return value reaches. */
  collectable: ReadonlySet<string>;
}

/** Facts about the whole trace, computed once (O(steps)), used for seeking and stepping. */
export interface PreparedTrace {
  trace: Trace;
  /** Indices of snapshot steps, ascending (always starts with 0 for a non-empty trace). */
  snapshots: readonly number[];
  /** Stack depth of the step's own thread after the step. */
  depth: Int32Array;
  /** Method name of the step thread's top frame after the step ('' when the stack is empty). */
  topMethod: readonly string[];
  /** Length of stdout after each step. */
  stdoutEnd: Int32Array;
  stdoutAll: string;
}

export function prepareTrace(trace: Trace): PreparedTrace {
  const n = trace.steps.length;
  const snapshots: number[] = [];
  const depth = new Int32Array(n);
  const topMethod: string[] = new Array<string>(n);
  const stdoutEnd = new Int32Array(n);
  const tops = new Map<number, { depth: number; top: string }>();
  let out = '';
  trace.steps.forEach((s, i) => {
    if (s.snapshot === true) {
      snapshots.push(i);
      tops.clear();
      for (const st of s.stacks ?? []) {
        tops.set(st.threadId, { depth: st.frames.length, top: st.frames[0]?.method ?? '' });
      }
    }
    if (s.frames) tops.set(s.threadId, { depth: s.frames.length, top: s.frames[0]?.method ?? '' });
    const t = tops.get(s.threadId);
    depth[i] = t?.depth ?? 0;
    topMethod[i] = t?.top ?? '';
    out += s.stdoutAppend ?? '';
    stdoutEnd[i] = out.length;
  });
  return { trace, snapshots, depth, topMethod, stdoutEnd, stdoutAll: out };
}

/** The last snapshot at or before step `i`. */
export function snapshotBefore(p: PreparedTrace, i: number): number {
  const s = p.snapshots;
  let lo = 0;
  let hi = s.length - 1;
  let best = 0;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (s[mid]! <= i) {
      best = s[mid]!;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  return best;
}

interface Working {
  heap: Map<string, HeapObject>;
  stacks: Map<number, readonly Frame[]>;
  threads: readonly ThreadState[];
}

function apply(w: Working, s: Step): void {
  if (s.snapshot === true) {
    w.heap = new Map();
    w.stacks = new Map();
    for (const st of s.stacks ?? []) w.stacks.set(st.threadId, st.frames);
  }
  for (const [id, obj] of Object.entries(s.heapChanges ?? {})) {
    if (obj === null) w.heap.delete(id);
    else w.heap.set(id, obj);
  }
  if (s.threads) w.threads = s.threads;
  if (s.frames) w.stacks.set(s.threadId, s.frames);
}

/**
 * The state at step `index`. Pass the state you are coming from to replay forward from it when
 * no snapshot lies in between (cheap single steps); otherwise the nearest snapshot is used.
 */
export function stateAt(p: PreparedTrace, index: number, from?: ExecState | null): ExecState {
  const steps = p.trace.steps;
  if (steps.length === 0) throw new Error('The trace has no steps');
  const i = Math.max(0, Math.min(index, steps.length - 1));
  if (from && from.index === i) return from;
  const snap = snapshotBefore(p, i);
  let start: number;
  let w: Working;
  if (from && from.index < i && from.index >= snap) {
    start = from.index + 1;
    w = { heap: new Map(from.heap), stacks: new Map(from.stacks), threads: from.threads };
  } else {
    start = snap;
    w = { heap: new Map(), stacks: new Map(), threads: [] };
  }
  for (let k = start; k <= i; k++) apply(w, steps[k]!);
  const step = steps[i]!;
  return {
    index: i,
    step,
    heap: w.heap,
    stacks: w.stacks,
    threads: w.threads,
    stdout: p.stdoutAll.slice(0, p.stdoutEnd[i]),
    collectable: collectableOf(w.heap, w.stacks, w.threads, step.returnValue),
  };
}

function refOf(v: Value | undefined): string | undefined {
  return v?.k === 'ref' ? v.id : undefined;
}

/**
 * Reachability (a teaching view, not real GC timing). Roots: `this` and locals of every frame of
 * every thread, class statics, interned strings (the constant pool keeps literals alive), monitors
 * held or waited on, and a value being returned right now.
 */
export function collectableOf(
  heap: ReadonlyMap<string, HeapObject>,
  stacks: ReadonlyMap<number, readonly Frame[]>,
  threads: readonly ThreadState[],
  returnValue?: Value,
): Set<string> {
  const seen = new Set<string>();
  const todo: string[] = [];
  const mark = (id: string | undefined) => {
    if (id !== undefined && !seen.has(id) && heap.has(id)) {
      seen.add(id);
      todo.push(id);
    }
  };
  for (const frames of stacks.values()) {
    for (const f of frames) {
      mark(f.thisRef);
      for (const l of f.locals) mark(refOf(l.value));
    }
  }
  for (const o of heap.values()) {
    if (o.kind === 'class-static' || o.interned === true) mark(o.id);
  }
  for (const t of threads) {
    t.holds.forEach(mark);
    mark(t.waitingOn);
  }
  mark(refOf(returnValue));
  while (todo.length > 0) {
    const o = heap.get(todo.pop()!)!;
    for (const v of Object.values(o.fields ?? {})) mark(refOf(v));
    for (const v of o.elements ?? []) mark(refOf(v));
  }
  const out = new Set<string>();
  for (const id of heap.keys()) if (!seen.has(id)) out.add(id);
  return out;
}

/** Natural order for heap ids ('@2' before '@10'); non-numeric ids after, alphabetically. */
export function compareHeapIds(a: string, b: string): number {
  const na = /^@(\d+)$/.exec(a);
  const nb = /^@(\d+)$/.exec(b);
  if (na && nb) return Number(na[1]) - Number(nb[1]);
  if (na) return -1;
  if (nb) return 1;
  return a.localeCompare(b);
}

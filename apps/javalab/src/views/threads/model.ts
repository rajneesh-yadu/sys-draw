/**
 * What the threads view draws, as plain data (J13): one lane per thread with its state over time,
 * the steps each thread ran, lock acquire / wait / release markers, who holds which monitor at a
 * step, and the wait-for graph with its deadlock cycles. Pure, so J-F7 is testable without layout.
 */
import type { HeapObject, ThreadState, Trace } from '@/core';
import { compareHeapIds, type ExecState } from '@/trace';
import { shortClass } from '../format';

export type ThreadStateName = ThreadState['state'];

/** Consecutive steps (inclusive) where a thread had one state. */
export interface StateRun {
  from: number;
  to: number;
  state: ThreadStateName;
}

/** Consecutive steps (inclusive) a thread executed (the step's `threadId`). */
export interface StepRun {
  from: number;
  to: number;
}

export interface ThreadLane {
  id: number;
  name: string;
  runs: StateRun[];
  ran: StepRun[];
  /** First and last step where the thread is listed. */
  first: number;
  last: number;
}

export type LockEventKind = 'acquire' | 'wait' | 'release';

export interface LockMarker {
  step: number;
  threadId: number;
  kind: LockEventKind;
  /** Heap id of the monitor. */
  lock: string;
}

/** Steps (inclusive) during which the same threads form a wait-for cycle. */
export interface DeadlockSpan {
  from: number;
  to: number;
  /** Thread ids in cycle order: each waits for the next, the last for the first. */
  threads: number[];
  /** The monitor each of those threads is blocked on (same order). */
  locks: string[];
}

export interface ThreadsTimeline {
  steps: number;
  lanes: ThreadLane[];
  markers: LockMarker[];
  deadlocks: DeadlockSpan[];
}

/** `from` waits for `to`: blocked on a monitor `to` holds, or `join()`ing thread `to`. */
export interface WaitEdge {
  from: number;
  to: number;
  kind: 'lock' | 'join';
  /** The monitor (for a join: the Thread object). */
  lock: string;
}

export interface WaitForGraph {
  edges: WaitEdge[];
  /** Each cycle is a deadlock: thread ids in order, starting with the smallest id. */
  cycles: number[][];
  /** Threads in a cycle. */
  deadlocked: ReadonlySet<number>;
  /** Threads not in a cycle but waiting (directly or not) for one that is. */
  stuck: ReadonlySet<number>;
}

const LOCK_KINDS: Partial<Record<string, LockEventKind>> = {
  'lock-acquire': 'acquire',
  'lock-wait': 'wait',
  'lock-release': 'release',
};

/** A Thread object on the heap names its thread (runner: `text` = thread name). */
function threadObjectName(o: HeapObject | undefined): string | undefined {
  return o && o.kind === 'object' && o.text !== undefined ? o.text : undefined;
}

/**
 * The wait-for graph of one moment. A BLOCKED thread waits for the owner of its monitor; a thread
 * WAITING on a live thread's Thread object is in `join()` and waits for that thread. A thread in
 * `Object.wait()` waits for a notify from anyone, so it has no edge. Every thread has at most one
 * edge, so cycles are found by following edges.
 */
export function waitForGraph(
  threads: readonly ThreadState[],
  heap?: ReadonlyMap<string, HeapObject>,
): WaitForGraph {
  const owner = new Map<string, number>();
  for (const t of threads) for (const h of t.holds) owner.set(h, t.id);
  const live = new Map<string, number>();
  for (const t of threads) if (t.state !== 'TERMINATED') live.set(t.name, t.id);

  const edges: WaitEdge[] = [];
  const next = new Map<number, number>();
  for (const t of threads) {
    if (t.waitingOn === undefined) continue;
    if (t.state === 'BLOCKED') {
      const o = owner.get(t.waitingOn);
      if (o !== undefined && o !== t.id) {
        edges.push({ from: t.id, to: o, kind: 'lock', lock: t.waitingOn });
        next.set(t.id, o);
      }
    } else if (t.state === 'WAITING' || t.state === 'TIMED_WAITING') {
      const name = threadObjectName(heap?.get(t.waitingOn));
      const target = name === undefined ? undefined : live.get(name);
      if (target !== undefined && target !== t.id) {
        edges.push({ from: t.id, to: target, kind: 'join', lock: t.waitingOn });
        next.set(t.id, target);
      }
    }
  }

  const cycles: number[][] = [];
  const deadlocked = new Set<number>();
  const done = new Set<number>();
  for (const start of [...next.keys()].sort((a, b) => a - b)) {
    if (done.has(start)) continue;
    const path: number[] = [];
    const onPath = new Map<number, number>();
    let cur: number | undefined = start;
    while (cur !== undefined && !done.has(cur) && !onPath.has(cur)) {
      onPath.set(cur, path.length);
      path.push(cur);
      cur = next.get(cur);
    }
    if (cur !== undefined && onPath.has(cur)) {
      const cyc = path.slice(onPath.get(cur));
      const min = cyc.indexOf(Math.min(...cyc));
      const ordered = [...cyc.slice(min), ...cyc.slice(0, min)];
      cycles.push(ordered);
      ordered.forEach((id) => deadlocked.add(id));
    }
    path.forEach((id) => done.add(id));
  }

  const stuck = new Set<number>();
  for (const id of next.keys()) {
    if (deadlocked.has(id)) continue;
    const seen = new Set<number>();
    let cur = next.get(id);
    while (cur !== undefined && !seen.has(cur)) {
      if (deadlocked.has(cur)) {
        stuck.add(id);
        break;
      }
      seen.add(cur);
      cur = next.get(cur);
    }
  }
  return { edges, cycles, deadlocked, stuck };
}

/** The monitor each thread of a cycle is blocked on (in cycle order). */
function cycleLocks(g: WaitForGraph, cycle: readonly number[]): string[] {
  return cycle.map((id) => g.edges.find((e) => e.from === id)?.lock ?? '');
}

/**
 * Lanes, lock markers and deadlock spans for a whole trace, in one pass (O(steps); the heap is
 * only followed for Thread objects, to recognise `join()`).
 */
export function threadsTimeline(trace: Trace): ThreadsTimeline {
  const lanes = new Map<number, ThreadLane>();
  const markers: LockMarker[] = [];
  const deadlocks: DeadlockSpan[] = [];
  const threadObjects = new Map<string, HeapObject>();
  let threads: readonly ThreadState[] = [];
  let open: DeadlockSpan[] = [];

  const lane = (id: number, name: string, i: number): ThreadLane => {
    let l = lanes.get(id);
    if (!l) {
      l = { id, name, runs: [], ran: [], first: i, last: i };
      lanes.set(id, l);
    }
    l.name = name;
    l.last = i;
    return l;
  };

  trace.steps.forEach((s, i) => {
    if (s.snapshot === true) threadObjects.clear();
    for (const [id, o] of Object.entries(s.heapChanges ?? {})) {
      if (o !== null && threadObjectName(o) !== undefined) threadObjects.set(id, o);
      else threadObjects.delete(id);
    }
    const changed = s.threads !== undefined;
    if (s.threads) threads = s.threads;

    for (const t of threads) {
      const l = lane(t.id, t.name, i);
      const last = l.runs[l.runs.length - 1];
      if (last && last.state === t.state && last.to === i - 1) last.to = i;
      else l.runs.push({ from: i, to: i, state: t.state });
    }
    const runner = lanes.get(s.threadId) ?? lane(s.threadId, `thread ${s.threadId}`, i);
    const lastRan = runner.ran[runner.ran.length - 1];
    if (lastRan && lastRan.to === i - 1) lastRan.to = i;
    else runner.ran.push({ from: i, to: i });

    const kind = LOCK_KINDS[s.event];
    if (kind && s.lock !== undefined) {
      markers.push({ step: i, threadId: s.threadId, kind, lock: s.lock });
    }

    if (changed || i === 0) {
      const g = waitForGraph(threads, threadObjects);
      const keys = new Set(g.cycles.map((c) => c.join(',')));
      const still: DeadlockSpan[] = [];
      for (const d of open) {
        if (keys.has(d.threads.join(','))) {
          still.push(d);
          keys.delete(d.threads.join(','));
        }
      }
      for (const c of g.cycles) {
        if (!keys.has(c.join(','))) continue;
        const d: DeadlockSpan = { from: i, to: i, threads: c, locks: cycleLocks(g, c) };
        deadlocks.push(d);
        still.push(d);
      }
      open = still;
    }
    for (const d of open) d.to = i;
  });

  return {
    steps: trace.steps.length,
    lanes: [...lanes.values()].sort((a, b) => a.id - b.id),
    markers,
    deadlocks,
  };
}

/** The deadlock (if any) in effect at `step`. */
export function deadlockAt(t: ThreadsTimeline, step: number): DeadlockSpan | undefined {
  return t.deadlocks.find((d) => d.from <= step && step <= d.to);
}

/** The state of a lane at `step` (undefined when the thread isn't listed then). */
export function laneStateAt(l: ThreadLane, step: number): ThreadStateName | undefined {
  return l.runs.find((r) => r.from <= step && step <= r.to)?.state;
}

/**
 * A readable name for a monitor: the static field that holds it (`Deadlock.accountA`), a thread
 * (`thread "worker-a"`) for join waits, `Workers.class` for a static synchronized method, else the
 * class and heap id (`Buffer @2`).
 */
export function lockLabel(heap: ReadonlyMap<string, HeapObject>, id: string): string {
  const o = heap.get(id);
  if (o?.kind === 'class-static') return `${shortClass(o.cls)}.class`;
  for (const s of [...heap.values()].sort((a, b) => compareHeapIds(a.id, b.id))) {
    if (s.kind !== 'class-static') continue;
    for (const [name, v] of Object.entries(s.fields ?? {})) {
      if (v.k === 'ref' && v.id === id) return `${shortClass(s.cls)}.${name}`;
    }
  }
  if (!o) return id;
  const thread = threadObjectName(o);
  if (thread !== undefined) return `thread "${thread}"`;
  return `${shortClass(o.cls)} ${id}`;
}

/** One row of the "who holds what" table. */
export interface LockRow {
  lock: string;
  label: string;
  owner?: number;
  /** BLOCKED: waiting to enter (or re-enter after wait()) the monitor. */
  blocked: number[];
  /** WAITING / TIMED_WAITING on it: in `wait()`, or `join()` for a Thread object. */
  waiting: number[];
}

export interface ThreadRow {
  id: number;
  name: string;
  state: ThreadStateName;
  holds: string[];
  waitingOn?: string;
  /** Top frame (method and line) of the thread at this step. */
  at?: { cls: string; method: string; line: number };
  current: boolean;
  deadlocked: boolean;
  stuck: boolean;
}

export interface ThreadsAt {
  threads: ThreadRow[];
  locks: LockRow[];
  graph: WaitForGraph;
}

/** Who holds and waits for what at one step. */
export function threadsAt(s: ExecState): ThreadsAt {
  const graph = waitForGraph(s.threads, s.heap);
  const rows = new Map<string, LockRow>();
  const row = (lock: string) => {
    let r = rows.get(lock);
    if (!r) {
      r = { lock, label: lockLabel(s.heap, lock), blocked: [], waiting: [] };
      rows.set(lock, r);
    }
    return r;
  };
  for (const t of s.threads) {
    for (const h of t.holds) row(h).owner = t.id;
    if (t.waitingOn !== undefined) {
      if (t.state === 'BLOCKED') row(t.waitingOn).blocked.push(t.id);
      else row(t.waitingOn).waiting.push(t.id);
    }
  }
  const threads: ThreadRow[] = [...s.threads]
    .sort((a, b) => a.id - b.id)
    .map((t) => {
      const top = s.stacks.get(t.id)?.[0];
      return {
        id: t.id,
        name: t.name,
        state: t.state,
        holds: t.holds,
        ...(t.waitingOn !== undefined ? { waitingOn: t.waitingOn } : {}),
        ...(top ? { at: { cls: top.cls, method: top.method, line: top.line } } : {}),
        current: t.id === s.step.threadId,
        deadlocked: graph.deadlocked.has(t.id),
        stuck: graph.stuck.has(t.id),
      };
    });
  const locks = [...rows.values()].sort((a, b) => compareHeapIds(a.lock, b.lock));
  return { threads, locks, graph };
}

/** "transfer-A-to-B holds Deadlock.accountA and waits for Deadlock.accountB, held by …". */
export function describeDeadlock(
  d: Pick<DeadlockSpan, 'threads' | 'locks'>,
  names: ReadonlyMap<number, string>,
  label: (lock: string) => string,
): string {
  const n = (id: number) => names.get(id) ?? `thread ${id}`;
  const parts = d.threads.map((id, k) => {
    const nextId = d.threads[(k + 1) % d.threads.length]!;
    return `${n(id)} waits for ${label(d.locks[k] ?? '')}, held by ${n(nextId)}`;
  });
  return `${parts.join('; ')}. None of them can go on.`;
}

/**
 * Merge step runs closer together than `gap` steps (less than a pixel apart at this width): a
 * 50,000-step trace in 2,400 px would otherwise draw tens of thousands of sub-pixel rects.
 */
export function thinRuns<T extends { from: number; to: number }>(
  runs: readonly T[],
  gap: number,
): T[] {
  if (gap <= 1 || runs.length < 2) return [...runs];
  const out: T[] = [];
  for (const r of runs) {
    const last = out[out.length - 1];
    if (last && r.from - last.to <= gap)
      out[out.length - 1] = { ...last, to: Math.max(last.to, r.to) };
    else out.push(r);
  }
  return out;
}

/** At most one marker of each kind per `gap` steps, the first kept. */
export function thinMarkers(markers: readonly LockMarker[], gap: number): LockMarker[] {
  if (gap <= 1) return [...markers];
  const seen = new Set<string>();
  return markers.filter((m) => {
    const key = `${m.kind}:${Math.floor(m.step / gap)}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

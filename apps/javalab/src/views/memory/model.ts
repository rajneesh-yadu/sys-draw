/**
 * What the memory view draws, as plain data: stack frames per thread, heap objects grouped into
 * bands (static fields, heap, String pool), and one arrow per reference. Pure, so the J-F4
 * checks ("two arrows to one object") are testable without layout.
 */
import type { Frame, HeapObject, ThreadState, Value } from '@/core';
import { compareHeapIds, type ExecState } from '@/trace';
import { renderCollections, type RenderedCollection } from '../collections';
import { lockLabel, waitForGraph } from '../threads/model';

/** A value cell: a primitive's text, or the heap id a reference points at. */
export interface Cell {
  /** Unique key of the cell (arrow source), e.g. `t1/f0/a` or `@2.name`. */
  key: string;
  label: string;
  type?: string;
  value: Value;
}

export interface FrameView {
  key: string;
  method: string;
  cls: string;
  line: number;
  /** `this` first (when present), then the locals. */
  cells: Cell[];
  top: boolean;
}

export interface ThreadView {
  id: number;
  name: string;
  state: ThreadState['state'] | 'UNKNOWN';
  current: boolean;
  frames: FrameView[];
  /** Monitors this thread holds (J13). */
  holds: { id: string; label: string }[];
  /** The monitor it is blocked on, or waits on in wait() / join(). */
  waitingOn?: { id: string; label: string };
  /** In a wait-for cycle at this step. */
  deadlocked: boolean;
}

/** Threads using an object as a monitor at this step (J13), by name. */
export interface MonitorView {
  owner?: string;
  blocked: string[];
  waiting: string[];
}

export interface ObjectView {
  id: string;
  object: HeapObject;
  collectable: boolean;
  /** Fields / elements; for a drawn collection, the values it draws as arrows. */
  cells: Cell[];
  /** Drawn by a renderer (J12) instead of as raw fields. */
  collection?: RenderedCollection;
  /** Held or waited on as a monitor (J13). */
  monitor?: MonitorView;
}

export interface Arrow {
  from: string;
  to: string;
}

export interface MemoryModel {
  threads: ThreadView[];
  statics: ObjectView[];
  heap: ObjectView[];
  pool: ObjectView[];
  arrows: Arrow[];
  /** Heap ids not drawn as boxes: collection internals, and values written inside a collection. */
  hidden: ReadonlySet<string>;
  /** Collectable JDK internals hidden while renderers draw (old nodes after treeify, …). */
  hiddenGarbage: number;
}

export interface MemoryOptions {
  /**
   * Collections to show as raw fields instead of their renderer: 'all', or a set of heap ids.
   * Default: every collection with a matching renderer is drawn.
   */
  raw?: 'all' | ReadonlySet<string>;
}

function frameView(threadId: number, f: Frame, i: number): FrameView {
  const key = `t${threadId}/f${i}`;
  const cells: Cell[] = [];
  if (f.thisRef !== undefined) {
    cells.push({ key: `${key}/this`, label: 'this', value: { k: 'ref', id: f.thisRef } });
  }
  for (const l of f.locals) {
    cells.push({ key: `${key}/${l.name}`, label: l.name, type: l.type, value: l.value });
  }
  return { key, method: f.method, cls: f.cls, line: f.line, cells, top: i === 0 };
}

function objectView(
  o: HeapObject,
  collectable: boolean,
  collection: RenderedCollection | undefined,
): ObjectView {
  if (collection) {
    const cells: Cell[] = collection.slots
      .filter((sl) => sl.value.k === 'ref' && !collection.inline.has(sl.value.id))
      .map((sl) => ({ key: sl.key, label: '', value: sl.value }));
    return { id: o.id, object: o, collectable, cells, collection };
  }
  const cells: Cell[] = [];
  if (o.kind === 'array') {
    (o.elements ?? []).forEach((v, i) =>
      cells.push({ key: `${o.id}[${i}]`, label: String(i), value: v }),
    );
  } else if (o.kind !== 'string') {
    for (const [name, v] of Object.entries(o.fields ?? {})) {
      cells.push({ key: `${o.id}.${name}`, label: name, value: v });
    }
  }
  return { id: o.id, object: o, collectable, cells };
}

/**
 * Collections drawn by renderers hide their internals (owned) and the values they write in place
 * (inline), unless something else visible points at those values too.
 */
function collectionsOf(s: ExecState, raw: MemoryOptions['raw']) {
  const rendered =
    raw === 'all'
      ? new Map<string, RenderedCollection>()
      : renderCollections(s.heap, raw ? (id) => raw.has(id) : undefined);
  const hidden = new Set<string>();
  const inline = new Set<string>();
  for (const rc of rendered.values()) {
    for (const id of rc.owned) hidden.add(id);
    for (const id of rc.inline) inline.add(id);
  }
  for (const id of rendered.keys()) inline.delete(id);
  for (const id of inline) hidden.add(id);
  // replaced internals (nodes before treeify, a table's old nodes) are garbage: hide them too
  let hiddenGarbage = 0;
  if (rendered.size > 0) {
    for (const o of s.heap.values()) {
      if (s.collectable.has(o.id) && /^java\..*\$/.test(o.cls) && !hidden.has(o.id)) {
        hidden.add(o.id);
        hiddenGarbage++;
      }
    }
  }
  // fixpoint: an inline value stays visible when a visible frame or object points at it
  const refsOf = (o: HeapObject): string[] => {
    const rc = rendered.get(o.id);
    const vals = rc
      ? rc.slots.map((x) => x.value).filter((v) => v.k === 'ref' && !rc.inline.has(v.id))
      : [...Object.values(o.fields ?? {}), ...(o.elements ?? [])];
    return vals.flatMap((v) => (v.k === 'ref' ? [v.id] : []));
  };
  const reached = new Set<string>();
  for (const frames of s.stacks.values())
    for (const f of frames) {
      if (f.thisRef) reached.add(f.thisRef);
      for (const l of f.locals) if (l.value.k === 'ref') reached.add(l.value.id);
    }
  let changed = true;
  while (changed) {
    changed = false;
    for (const id of reached) {
      if (inline.has(id) && hidden.has(id)) {
        hidden.delete(id);
        changed = true;
      }
    }
    for (const o of s.heap.values()) {
      if (hidden.has(o.id) || s.collectable.has(o.id)) continue;
      for (const id of refsOf(o)) {
        if (!reached.has(id)) {
          reached.add(id);
          if (inline.has(id) && hidden.has(id)) changed = true;
        }
      }
    }
  }
  return { rendered, hidden, hiddenGarbage };
}

export function memoryModel(s: ExecState, options: MemoryOptions = {}): MemoryModel {
  const { rendered, hidden, hiddenGarbage } = collectionsOf(s, options.raw);
  const known = new Map(s.threads.map((t) => [t.id, t]));
  const ids = [...new Set([...s.threads.map((t) => t.id), ...s.stacks.keys()])].sort(
    (a, b) => a - b,
  );
  const graph = waitForGraph(s.threads, s.heap);
  const lock = (id: string) => ({ id, label: lockLabel(s.heap, id) });
  const threads: ThreadView[] = ids.map((id) => {
    const t = known.get(id);
    return {
      id,
      name: t?.name ?? `thread ${id}`,
      state: t?.state ?? 'UNKNOWN',
      current: id === s.step.threadId,
      frames: (s.stacks.get(id) ?? []).map((f, i) => frameView(id, f, i)),
      holds: (t?.holds ?? []).map(lock),
      ...(t?.waitingOn !== undefined ? { waitingOn: lock(t.waitingOn) } : {}),
      deadlocked: graph.deadlocked.has(id),
    };
  });
  const monitors = new Map<string, MonitorView>();
  const monitor = (id: string) => {
    let m = monitors.get(id);
    if (!m) {
      m = { blocked: [], waiting: [] };
      monitors.set(id, m);
    }
    return m;
  };
  for (const t of s.threads) {
    for (const h of t.holds) monitor(h).owner = t.name;
    if (t.waitingOn !== undefined) {
      (t.state === 'BLOCKED' ? monitor(t.waitingOn).blocked : monitor(t.waitingOn).waiting).push(
        t.name,
      );
    }
  }

  const statics: ObjectView[] = [];
  const heap: ObjectView[] = [];
  const pool: ObjectView[] = [];
  for (const id of [...s.heap.keys()].sort(compareHeapIds)) {
    if (hidden.has(id)) continue;
    const o = s.heap.get(id)!;
    const v = objectView(o, s.collectable.has(id), rendered.get(id));
    const m = monitors.get(id);
    if (m) v.monitor = m;
    if (o.kind === 'class-static') statics.push(v);
    else if (o.kind === 'string' && o.interned === true) pool.push(v);
    else heap.push(v);
  }

  const arrows: Arrow[] = [];
  const add = (cells: readonly Cell[]) => {
    for (const c of cells) {
      if (c.value.k === 'ref' && s.heap.has(c.value.id) && !hidden.has(c.value.id))
        arrows.push({ from: c.key, to: c.value.id });
    }
  };
  for (const t of threads) for (const f of t.frames) add(f.cells);
  for (const o of [...statics, ...heap, ...pool]) add(o.cells);
  return { threads, statics, heap, pool, arrows, hidden, hiddenGarbage };
}

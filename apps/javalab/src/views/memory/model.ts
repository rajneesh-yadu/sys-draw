/**
 * What the memory view draws, as plain data: stack frames per thread, heap objects grouped into
 * bands (static fields, heap, String pool), and one arrow per reference. Pure, so the J-F4
 * checks ("two arrows to one object") are testable without layout.
 */
import type { Frame, HeapObject, ThreadState, Value } from '@/core';
import { compareHeapIds, type ExecState } from '@/trace';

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
}

export interface ObjectView {
  id: string;
  object: HeapObject;
  collectable: boolean;
  cells: Cell[];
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

function objectView(o: HeapObject, collectable: boolean): ObjectView {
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

export function memoryModel(s: ExecState): MemoryModel {
  const known = new Map(s.threads.map((t) => [t.id, t]));
  const ids = [...new Set([...s.threads.map((t) => t.id), ...s.stacks.keys()])].sort(
    (a, b) => a - b,
  );
  const threads: ThreadView[] = ids.map((id) => {
    const t = known.get(id);
    return {
      id,
      name: t?.name ?? `thread ${id}`,
      state: t?.state ?? 'UNKNOWN',
      current: id === s.step.threadId,
      frames: (s.stacks.get(id) ?? []).map((f, i) => frameView(id, f, i)),
    };
  });

  const statics: ObjectView[] = [];
  const heap: ObjectView[] = [];
  const pool: ObjectView[] = [];
  for (const id of [...s.heap.keys()].sort(compareHeapIds)) {
    const o = s.heap.get(id)!;
    const v = objectView(o, s.collectable.has(id));
    if (o.kind === 'class-static') statics.push(v);
    else if (o.kind === 'string' && o.interned === true) pool.push(v);
    else heap.push(v);
  }

  const arrows: Arrow[] = [];
  const add = (cells: readonly Cell[]) => {
    for (const c of cells) {
      if (c.value.k === 'ref' && s.heap.has(c.value.id))
        arrows.push({ from: c.key, to: c.value.id });
    }
  };
  for (const t of threads) for (const f of t.frames) add(f.cells);
  for (const o of [...statics, ...heap, ...pool]) add(o.cells);
  return { threads, statics, heap, pool, arrows };
}

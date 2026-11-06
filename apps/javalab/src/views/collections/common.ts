/**
 * Shared helpers for collection models: reading fields of runner internals, value slots (the
 * places a renderer draws a key, value or element) and the tree layout used by TreeMap, tree bins
 * and the PriorityQueue heap.
 */
import type { HeapObject, Value } from '@/core';
import { primitiveText, shortClass } from '../format';

export type Heap = ReadonlyMap<string, HeapObject>;

/**
 * A value a renderer draws (a key, a map value, a list element). `key` is stable across steps
 * (built from the collection id and a node id or an array index), so the memory view can draw an
 * arrow from it and diffs can tell what changed.
 */
export interface Slot {
  key: string;
  value: Value;
}

/** Collects the slots a model creates. */
export class Slots {
  readonly all: Slot[] = [];
  constructor(readonly owner: string) {}
  add(part: string, value: Value | undefined): Slot {
    const s: Slot = { key: `${this.owner}#${part}`, value: value ?? { k: 'null' } };
    this.all.push(s);
    return s;
  }
}

export const NULL: Value = { k: 'null' };

export function field(o: HeapObject | undefined, name: string): Value | undefined {
  return o?.fields?.[name];
}

/** The object a field points at, if it is on the heap. */
export function refField(heap: Heap, o: HeapObject | undefined, name: string) {
  const v = field(o, name);
  return v?.k === 'ref' ? heap.get(v.id) : undefined;
}

export function refId(v: Value | undefined): string | null {
  return v?.k === 'ref' ? v.id : null;
}

export function intField(o: HeapObject | undefined, name: string): number | undefined {
  const v = field(o, name);
  if (v?.k !== 'prim') return undefined;
  return typeof v.v === 'number' ? v.v : Number(v.v);
}

export function boolField(o: HeapObject | undefined, name: string): boolean | undefined {
  const v = field(o, name);
  return v?.k === 'prim' && typeof v.v === 'boolean' ? v.v : undefined;
}

/** Length of an array object (the runner sends `fields.length` when it cut the elements). */
export function arrayLength(a: HeapObject): number {
  return intField(a, 'length') ?? a.elements?.length ?? 0;
}

const MAX_INLINE = 24;
const clip = (s: string) => (s.length > MAX_INLINE ? `${s.slice(0, MAX_INLINE - 1)}…` : s);

/**
 * Text for a value drawn inside a collection, or null when it needs an arrow. Primitives, null,
 * strings, boxed values, enum constants and small value objects (at most 3 primitive/string
 * fields, like `record Key(int id)`) are written in place: `"apple"`, `42`, `RED`, `Key(3)`.
 */
export function inlineText(heap: Heap, v: Value): string | null {
  const p = primitiveText(v);
  if (p !== null) return p;
  if (v.k !== 'ref') return null;
  const o = heap.get(v.id);
  if (!o) return null;
  if (o.kind === 'string') return clip(JSON.stringify(o.text ?? ''));
  if (o.kind === 'boxed') {
    const b = o.fields?.value;
    return b ? primitiveText(b) : null;
  }
  if (o.kind !== 'object' || o.cls.startsWith('java.')) return null;
  const fields = Object.entries(o.fields ?? {});
  const name = o.fields?.name;
  if (o.fields?.ordinal?.k === 'prim' && name?.k === 'ref') {
    const n = heap.get(name.id);
    if (n?.kind === 'string') return n.text ?? null; // enum constant
  }
  if (fields.length === 0 || fields.length > 3) return null;
  const parts: string[] = [];
  for (const [, fv] of fields) {
    const t = fv.k === 'ref' ? simpleText(heap, fv) : primitiveText(fv);
    if (t === null) return null;
    parts.push(t);
  }
  return clip(`${shortClass(o.cls).split('.').pop()}(${parts.join(', ')})`);
}

function simpleText(heap: Heap, v: Value): string | null {
  if (v.k !== 'ref') return primitiveText(v);
  const o = heap.get(v.id);
  if (o?.kind === 'string') return JSON.stringify(o.text ?? '');
  if (o?.kind === 'boxed' && o.fields?.value) return primitiveText(o.fields.value);
  return null;
}

/** Heap ids a value written in place stands for (the object and, for value objects, its strings). */
export function inlineIds(heap: Heap, v: Value): string[] {
  if (v.k !== 'ref' || inlineText(heap, v) === null) return [];
  const o = heap.get(v.id);
  const out = [v.id];
  for (const fv of Object.values(o?.fields ?? {})) if (fv.k === 'ref') out.push(fv.id);
  return out;
}

// ---------- Trees ----------

export interface TreeNodeView {
  id: string;
  /** In-order rank: 0 is the leftmost node. */
  x: number;
  depth: number;
  red: boolean;
  key: Slot;
  value?: Slot;
  /** Extra label under the key (e.g. the array index of a heap node). */
  note?: string;
}

export interface TreeLayout {
  nodes: TreeNodeView[];
  edges: { from: string; to: string; side: 'left' | 'right' }[];
  /** Number of levels (0 for an empty tree). */
  height: number;
  /** The walk stopped at a cycle, a missing node or the node limit. */
  cut: boolean;
}

export const MAX_TREE_NODES = 255;

/**
 * Lays out a binary tree: x = in-order rank, y = depth. `children` returns the left and right
 * child (or null); `node` turns a tree node into its view (without x/depth).
 */
export function layoutTree<T>(
  root: T | null,
  id: (t: T) => string,
  children: (t: T) => [T | null, T | null],
  node: (t: T) => Omit<TreeNodeView, 'x' | 'depth'>,
): TreeLayout {
  const out: TreeLayout = { nodes: [], edges: [], height: 0, cut: false };
  const seen = new Set<string>();
  let rank = 0;
  // iterative in-order walk (trees from the runner can be deep or broken)
  const stack: { t: T; depth: number; visited: boolean }[] = [];
  if (root !== null) stack.push({ t: root, depth: 0, visited: false });
  while (stack.length > 0) {
    const top = stack.pop()!;
    const tid = id(top.t);
    const [l, r] = children(top.t);
    if (top.visited) {
      out.nodes.push({ ...node(top.t), x: rank++, depth: top.depth });
      out.height = Math.max(out.height, top.depth + 1);
      if (r !== null) {
        if (seen.has(id(r)) || seen.size >= MAX_TREE_NODES) out.cut = true;
        else {
          seen.add(id(r));
          out.edges.push({ from: tid, to: id(r), side: 'right' });
          stack.push({ t: r, depth: top.depth + 1, visited: false });
        }
      }
      continue;
    }
    seen.add(tid);
    stack.push({ ...top, visited: true });
    if (l !== null) {
      if (seen.has(id(l)) || seen.size >= MAX_TREE_NODES) out.cut = true;
      else {
        seen.add(id(l));
        out.edges.push({ from: tid, to: id(l), side: 'left' });
        stack.push({ t: l, depth: top.depth + 1, visited: false });
      }
    }
  }
  return out;
}

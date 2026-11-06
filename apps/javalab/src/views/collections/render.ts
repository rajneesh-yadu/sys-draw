/**
 * From a heap object to a drawn collection: find the renderer entry whose `matches` include the
 * object's `renderHint`, build its model from the runner's internals, and work out which heap
 * objects the drawing replaces (the table, nodes and backing arrays: "owned") and which values it
 * writes in place ("inline"). Also the diff against the previous step (what changed, resizes).
 */
import type { HeapObject, Renderer, Value } from '@/core';
import type { ExecState } from '@/trace';
import { registry } from '@/registry';
import { inlineIds, Slots, type Heap, type Slot } from './common';
import {
  concurrentHashMapModel,
  hashMapModel,
  hashSetModel,
  MIN_TREEIFY_CAPACITY,
  TREEIFY_THRESHOLD,
  type HashModel,
} from './hash';
import {
  arrayDequeModel,
  arrayListModel,
  linkedListModel,
  type ArrayDequeModel,
  type ArrayListModel,
  type LinkedListModel,
} from './lists';
import {
  priorityQueueModel,
  treeMapModel,
  type PriorityQueueModel,
  type TreeMapModel,
} from './trees';

export type CollectionModel =
  | HashModel
  | ArrayListModel
  | LinkedListModel
  | ArrayDequeModel
  | TreeMapModel
  | PriorityQueueModel;

type ModelFn = (heap: Heap, o: HeapObject, slots: Slots) => CollectionModel | null;

/** Renderer `component` names → model builders. Every renderer entry must name one of these. */
export const COLLECTION_MODELS: Readonly<Record<string, ModelFn>> = {
  HashMapRenderer: hashMapModel,
  HashSetRenderer: hashSetModel,
  ConcurrentHashMapRenderer: concurrentHashMapModel,
  ArrayListRenderer: arrayListModel,
  LinkedListRenderer: linkedListModel,
  ArrayDequeRenderer: arrayDequeModel,
  TreeMapRenderer: treeMapModel,
  PriorityQueueRenderer: priorityQueueModel,
};

export interface RenderedCollection {
  id: string;
  object: HeapObject;
  renderer: Renderer;
  model: CollectionModel;
  /** Every key / value / element the drawing shows. */
  slots: Slot[];
  /** Internal objects the drawing replaces (tables, nodes, backing arrays, HashSet's dummy value). */
  owned: ReadonlySet<string>;
  /** Objects written in place in the drawing (strings, boxed values, small value objects). */
  inline: ReadonlySet<string>;
}

let byHint: Map<string, Renderer> | null = null;
function renderers(): Map<string, Renderer> {
  if (!byHint) {
    byHint = new Map();
    for (const r of registry.renderers()) for (const m of r.matches) byHint.set(m, r);
  }
  return byHint;
}

/** Class names to send to the runner as `renderHints`, so traces carry the internals renderers draw. */
export function renderHints(): string[] {
  return [...renderers().keys()].sort();
}

/** The renderer entry for a heap object, if its renderHint matches one. */
export function rendererFor(o: HeapObject): Renderer | null {
  return o.renderHint ? (renderers().get(o.renderHint) ?? null) : null;
}

/**
 * Draw `o` with its renderer, or null: no renderHint match, or the trace has the runner's summary
 * instead of internals (recorded without render hints) — then the memory view shows raw fields.
 */
export function renderCollection(heap: Heap, o: HeapObject): RenderedCollection | null {
  const renderer = rendererFor(o);
  const fn = renderer ? COLLECTION_MODELS[renderer.component] : undefined;
  if (!renderer || !fn) return null;
  const slots = new Slots(o.id);
  const model = fn(heap, o, slots);
  if (!model) return null;
  const stops = new Set<string>();
  const inline = new Set<string>();
  for (const s of slots.all) {
    if (s.value.k === 'ref') stops.add(s.value.id);
    for (const id of inlineIds(heap, s.value)) inline.add(id);
  }
  return {
    id: o.id,
    object: o,
    renderer,
    model,
    slots: slots.all,
    owned: ownedBy(heap, o, stops),
    inline,
  };
}

/** Everything reachable from `o` without passing through a drawn value. */
function ownedBy(heap: Heap, o: HeapObject, stops: ReadonlySet<string>): Set<string> {
  const owned = new Set<string>();
  const queue: HeapObject[] = [o];
  const visit = (v: Value) => {
    if (v.k !== 'ref' || stops.has(v.id) || owned.has(v.id) || v.id === o.id) return;
    const t = heap.get(v.id);
    if (!t || t.kind === 'class-static') return;
    owned.add(v.id);
    queue.push(t);
  };
  while (queue.length > 0) {
    const cur = queue.pop()!;
    for (const v of Object.values(cur.fields ?? {})) visit(v);
    for (const v of cur.elements ?? []) visit(v);
  }
  return owned;
}

/** Every collection on the heap that has a renderer (keyed by heap id). */
export function renderCollections(
  heap: Heap,
  skip?: (id: string) => boolean,
): Map<string, RenderedCollection> {
  const out = new Map<string, RenderedCollection>();
  for (const o of heap.values()) {
    if (!o.renderHint || skip?.(o.id)) continue;
    const rc = renderCollection(heap, o);
    if (rc) out.set(o.id, rc);
  }
  // a collection inside another's internals (HashSet's HashMap) is drawn by the outer one
  for (const rc of [...out.values()]) for (const id of rc.owned) out.delete(id);
  return out;
}

// ---------- Changes since the previous step ----------

export interface CollectionChange {
  /** Slot keys whose value is new or different. */
  changed: ReadonlySet<string>;
  /** Hash entries that moved bucket (resize): node id → previous bucket index. */
  movedFrom: ReadonlyMap<string, number>;
  /** What happened, in a sentence (resize, growth, treeify, new root). */
  note: string | null;
}

export const NO_CHANGE: CollectionChange = { changed: new Set(), movedFrom: new Map(), note: null };

const sameValue = (a: Value, b: Value) =>
  a.k === b.k &&
  (a.k === 'ref'
    ? a.id === (b as { id: string }).id
    : a.k === 'null' || (b as { v: unknown }).v === a.v);

export function collectionChange(
  cur: RenderedCollection,
  prev: RenderedCollection | null,
): CollectionChange {
  if (!prev || prev.model.kind !== cur.model.kind) return NO_CHANGE;
  const before = new Map(prev.slots.map((s) => [s.key, s.value]));
  const changed = new Set<string>();
  for (const s of cur.slots) {
    const p = before.get(s.key);
    if (p === undefined ? s.value.k !== 'null' : !sameValue(p, s.value)) changed.add(s.key);
  }
  const movedFrom = new Map<string, number>();
  let note: string | null = null;
  const m = cur.model;
  const pm = prev.model;
  if (m.kind === 'hash' && pm.kind === 'hash') {
    if (pm.capacity === 0 && m.capacity > 0) {
      note = `First put: a table of ${m.capacity} buckets was allocated.`;
    } else if (pm.capacity !== m.capacity && m.capacity > 0) {
      const old = new Map<string, number>();
      for (const b of pm.buckets) for (const e of b.entries) old.set(e.node, b.index);
      for (const b of m.buckets)
        for (const e of b.entries) {
          const was = old.get(e.node);
          if (was !== undefined && was !== b.index) movedFrom.set(e.node, was);
        }
      const why =
        m.variant === 'concurrent'
          ? ''
          : pm.threshold !== undefined && m.size > pm.threshold
            ? ` because size ${m.size} passed the threshold ${pm.threshold}`
            : ` instead of turning a long chain into a tree (fewer than ${MIN_TREEIFY_CAPACITY} buckets)`;
      note = `Resized: ${pm.capacity} → ${m.capacity} buckets${why}. Every entry is re-indexed with hash & (${m.capacity} − 1); ${movedFrom.size} moved.`;
    } else {
      const wasTree = new Set(pm.buckets.filter((b) => b.kind === 'tree').map((b) => b.index));
      const tree = m.buckets.find((b) => b.kind === 'tree' && !wasTree.has(b.index));
      if (tree) {
        note = `Treeified: bucket ${tree.index} reached ${TREEIFY_THRESHOLD}+ entries in a table of ${m.capacity}, so its chain became a red-black tree.`;
      }
    }
  } else if (
    (m.kind === 'arraylist' && pm.kind === 'arraylist') ||
    (m.kind === 'arraydeque' && pm.kind === 'arraydeque') ||
    (m.kind === 'priorityqueue' && pm.kind === 'priorityqueue')
  ) {
    if (pm.capacity !== m.capacity) {
      note =
        pm.capacity === 0
          ? `First add: a backing array of ${m.capacity} slots was allocated.`
          : `Grew: the ${pm.capacity}-slot array was full, so its elements were copied into a new array of ${m.capacity}.`;
    }
  } else if (m.kind === 'treemap' && pm.kind === 'treemap') {
    if (pm.rootId !== null && m.rootId !== pm.rootId) {
      note = 'Rebalanced: a rotation gave the tree a new root.';
    }
  }
  return { changed, movedFrom, note };
}

/** The collection with this heap id at another step, drawn the same way (or null). */
export function previous(exec: Pick<ExecState, 'heap'>, id: string): RenderedCollection | null {
  const o = exec.heap.get(id);
  return o ? renderCollection(exec.heap, o) : null;
}

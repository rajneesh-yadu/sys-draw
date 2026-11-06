/**
 * Hash tables from runner internals: HashMap (and LinkedHashMap), HashSet (a HashMap inside) and
 * ConcurrentHashMap. One model for all three: the table's capacity and the non-empty buckets,
 * each a chain of nodes, a red-black tree bin, or (ConcurrentHashMap) a forwarding node.
 */
import type { HeapObject } from '@/core';
import {
  arrayLength,
  boolField,
  field,
  intField,
  layoutTree,
  refField,
  refId,
  type Heap,
  type Slot,
  type Slots,
  type TreeLayout,
} from './common';

/** java.util.HashMap.TREEIFY_THRESHOLD and MIN_TREEIFY_CAPACITY (the same in ConcurrentHashMap). */
export const TREEIFY_THRESHOLD = 8;
export const MIN_TREEIFY_CAPACITY = 64;

export interface HashEntry {
  node: string;
  hash: number;
  key: Slot;
  /** Absent for sets. */
  value?: Slot;
}

export interface HashBucket {
  index: number;
  kind: 'chain' | 'tree' | 'moved' | 'reserved';
  /** In `next` order (for tree bins too: tree nodes keep the list for iteration). */
  entries: HashEntry[];
  tree?: TreeLayout;
}

export interface HashModel {
  kind: 'hash';
  variant: 'hashmap' | 'hashset' | 'concurrent';
  size: number;
  /** Table length; 0 before the first put allocates it. */
  capacity: number;
  tableId: string | null;
  /** Non-empty buckets, by index. */
  buckets: HashBucket[];
  /** HashMap: resize when size passes this (before allocation: the initial capacity, if any). */
  threshold?: number;
  loadFactor?: number;
  /** ConcurrentHashMap: sizeCtl (> 0 next resize, -1 initialising, < -1 resizing). */
  sizeCtl?: number;
  baseCount?: number;
  counterCells?: number[];
  /** ConcurrentHashMap: capacity of the table a resize is moving bins into. */
  nextCapacity?: number;
  /** The runner cut the table (more than its element limit). */
  truncated: boolean;
}

const MAX_CHAIN = 512;

/** The `table` array of a HashMap / ConcurrentHashMap as buckets. */
function readTable(
  heap: Heap,
  table: HeapObject | undefined,
  slots: Slots,
  opts: { valueField: string; set: boolean; concurrent: boolean },
): { buckets: HashBucket[]; capacity: number; truncated: boolean } {
  if (!table) return { buckets: [], capacity: 0, truncated: false };
  const capacity = arrayLength(table);
  const els = table.elements ?? [];
  const buckets: HashBucket[] = [];
  const entry = (n: HeapObject): HashEntry => ({
    node: n.id,
    hash: intField(n, 'hash') ?? 0,
    key: slots.add(`${n.id}.key`, field(n, 'key')),
    ...(opts.set ? {} : { value: slots.add(`${n.id}.value`, field(n, opts.valueField)) }),
  });
  const chain = (first: HeapObject | undefined): HashEntry[] => {
    const out: HashEntry[] = [];
    const seen = new Set<string>();
    for (
      let n = first;
      n && !seen.has(n.id) && out.length < MAX_CHAIN;
      n = refField(heap, n, 'next')
    ) {
      seen.add(n.id);
      if (n.fields?.key === undefined) break; // stub past the runner's limits
      out.push(entry(n));
    }
    return out;
  };
  const tree = (root: HeapObject | undefined): TreeLayout =>
    layoutTree(
      root ?? null,
      (n) => n.id,
      (n) => [refField(heap, n, 'left') ?? null, refField(heap, n, 'right') ?? null],
      (n) => {
        const e = entry(n);
        return {
          id: n.id,
          red: boolField(n, 'red') === true,
          key: e.key,
          ...(e.value ? { value: e.value } : {}),
        };
      },
    );
  els.forEach((v, index) => {
    const id = refId(v);
    const head = id ? heap.get(id) : undefined;
    if (!head) return;
    const cls = head.cls;
    if (cls.endsWith('$ForwardingNode')) {
      buckets.push({ index, kind: 'moved', entries: [] });
    } else if (cls.endsWith('$ReservationNode')) {
      buckets.push({ index, kind: 'reserved', entries: [] });
    } else if (cls.endsWith('$TreeBin')) {
      // ConcurrentHashMap: the bin holds the root; `first` is the iteration list
      buckets.push({
        index,
        kind: 'tree',
        entries: chain(refField(heap, head, 'first')),
        tree: tree(refField(heap, head, 'root')),
      });
    } else if (cls.endsWith('$TreeNode')) {
      // HashMap keeps the root first in the bucket; walk up in case it's not
      let root = head;
      const seen = new Set<string>();
      for (
        let p = refField(heap, root, 'parent');
        p && !seen.has(p.id);
        p = refField(heap, p, 'parent')
      ) {
        seen.add(p.id);
        root = p;
      }
      // the iteration list starts at the bucket head
      buckets.push({ index, kind: 'tree', entries: chain(head), tree: tree(root) });
    } else {
      buckets.push({ index, kind: 'chain', entries: chain(head) });
    }
  });
  return { buckets, capacity, truncated: els.length < capacity };
}

/** Does this object carry real internals (not the runner's summary)? */
const hasField = (o: HeapObject | undefined, name: string) => o?.fields?.[name] !== undefined;

export function hashMapModel(heap: Heap, o: HeapObject, slots: Slots): HashModel | null {
  if (!hasField(o, 'table') || !hasField(o, 'threshold')) return null;
  const t = readTable(heap, refField(heap, o, 'table'), slots, {
    valueField: 'value',
    set: false,
    concurrent: false,
  });
  return {
    kind: 'hash',
    variant: 'hashmap',
    size: intField(o, 'size') ?? 0,
    tableId: refId(field(o, 'table')),
    threshold: intField(o, 'threshold') ?? 0,
    loadFactor: intField(o, 'loadFactor') ?? 0.75,
    ...t,
  };
}

export function hashSetModel(heap: Heap, o: HeapObject, slots: Slots): HashModel | null {
  const map = refField(heap, o, 'map');
  if (!map || !hasField(map, 'table')) return null;
  const t = readTable(heap, refField(heap, map, 'table'), slots, {
    valueField: 'value',
    set: true,
    concurrent: false,
  });
  return {
    kind: 'hash',
    variant: 'hashset',
    size: intField(map, 'size') ?? 0,
    tableId: refId(field(map, 'table')),
    threshold: intField(map, 'threshold') ?? 0,
    loadFactor: intField(map, 'loadFactor') ?? 0.75,
    ...t,
  };
}

export function concurrentHashMapModel(heap: Heap, o: HeapObject, slots: Slots): HashModel | null {
  if (!hasField(o, 'table') || !hasField(o, 'sizeCtl')) return null;
  const t = readTable(heap, refField(heap, o, 'table'), slots, {
    valueField: 'val',
    set: false,
    concurrent: true,
  });
  const cells = refField(heap, o, 'counterCells');
  const counterCells = (cells?.elements ?? [])
    .map((v) => intField(v.k === 'ref' ? heap.get(v.id) : undefined, 'value'))
    .filter((n): n is number => n !== undefined);
  const baseCount = intField(o, 'baseCount') ?? 0;
  const next = refField(heap, o, 'nextTable');
  return {
    kind: 'hash',
    variant: 'concurrent',
    size: baseCount + counterCells.reduce((a, b) => a + b, 0),
    tableId: refId(field(o, 'table')),
    sizeCtl: intField(o, 'sizeCtl') ?? 0,
    baseCount,
    counterCells,
    ...(next ? { nextCapacity: arrayLength(next) } : {}),
    ...t,
  };
}

/** Why a long chain is (not) a tree yet — the J-F6 rule, in words. */
export function treeifyNote(m: HashModel, b: HashBucket): string | null {
  if (b.kind === 'tree') {
    return `Tree bin: ${b.entries.length} entries in a red-black tree (O(log n) lookups instead of walking a chain).`;
  }
  if (
    b.kind === 'chain' &&
    b.entries.length >= TREEIFY_THRESHOLD &&
    m.capacity < MIN_TREEIFY_CAPACITY
  ) {
    return `${b.entries.length} entries in one chain, but the table has only ${m.capacity} buckets: below ${MIN_TREEIFY_CAPACITY}, HashMap doubles the table instead of building a tree bin.`;
  }
  return null;
}

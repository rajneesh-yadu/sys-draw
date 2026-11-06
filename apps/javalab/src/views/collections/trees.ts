/** Tree-shaped collections from runner internals: TreeMap / TreeSet (red-black) and PriorityQueue (binary heap). */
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
import type { ArraySlot } from './lists';

export interface TreeMapModel {
  kind: 'treemap';
  variant: 'map' | 'set';
  size: number;
  rootId: string | null;
  tree: TreeLayout;
  /** null = natural ordering. */
  comparator: Slot | null;
}

function treeOf(heap: Heap, map: HeapObject, slots: Slots, set: boolean): TreeLayout {
  return layoutTree(
    refField(heap, map, 'root') ?? null,
    (e) => e.id,
    (e) => [refField(heap, e, 'left') ?? null, refField(heap, e, 'right') ?? null],
    (e) => ({
      id: e.id,
      // TreeMap.Entry.color: true = BLACK
      red: boolField(e, 'color') === false,
      key: slots.add(`${e.id}.key`, field(e, 'key')),
      ...(set ? {} : { value: slots.add(`${e.id}.value`, field(e, 'value')) }),
    }),
  );
}

function comparatorSlot(map: HeapObject, slots: Slots): Slot | null {
  const c = field(map, 'comparator');
  return c?.k === 'ref' ? slots.add('comparator', c) : null;
}

export function treeMapModel(heap: Heap, o: HeapObject, slots: Slots): TreeMapModel | null {
  // TreeSet wraps a NavigableMap in `m`
  const set = field(o, 'm') !== undefined;
  const map = set ? refField(heap, o, 'm') : o;
  if (!map || field(map, 'root') === undefined) return null;
  return {
    kind: 'treemap',
    variant: set ? 'set' : 'map',
    size: intField(map, 'size') ?? 0,
    rootId: refId(field(map, 'root')),
    tree: treeOf(heap, map, slots, set),
    comparator: comparatorSlot(map, slots),
  };
}

export interface PriorityQueueModel {
  kind: 'priorityqueue';
  size: number;
  capacity: number;
  arrayId: string | null;
  slots: ArraySlot[];
  /** The used part of the array as a tree: children of i at 2i+1 and 2i+2. */
  tree: TreeLayout;
  comparator: Slot | null;
  truncated: boolean;
}

export function priorityQueueModel(
  heap: Heap,
  o: HeapObject,
  slots: Slots,
): PriorityQueueModel | null {
  if (field(o, 'queue') === undefined) return null;
  const arr = refField(heap, o, 'queue');
  const size = intField(o, 'size') ?? 0;
  const els = arr?.elements ?? [];
  const arraySlots: ArraySlot[] = els.map((v, index) => ({
    index,
    slot: slots.add(`[${index}]`, v),
    used: index < size,
  }));
  const used = Math.min(size, els.length);
  const tree = layoutTree<number>(
    used > 0 ? 0 : null,
    (i) => `${o.id}[${i}]`,
    (i) => [2 * i + 1 < used ? 2 * i + 1 : null, 2 * i + 2 < used ? 2 * i + 2 : null],
    (i) => ({ id: `${o.id}[${i}]`, red: false, key: arraySlots[i]!.slot, note: `[${i}]` }),
  );
  return {
    kind: 'priorityqueue',
    size,
    capacity: arr ? arrayLength(arr) : 0,
    arrayId: refId(field(o, 'queue')),
    slots: arraySlots,
    tree,
    comparator: comparatorSlot(o, slots),
    truncated: els.length < (arr ? arrayLength(arr) : 0),
  };
}

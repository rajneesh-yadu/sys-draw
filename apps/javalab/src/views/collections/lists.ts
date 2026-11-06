/** Array- and node-backed sequences from runner internals: ArrayList, LinkedList, ArrayDeque. */
import type { HeapObject } from '@/core';
import {
  arrayLength,
  field,
  intField,
  refField,
  refId,
  type Heap,
  type Slot,
  type Slots,
} from './common';

export interface ArraySlot {
  index: number;
  slot: Slot;
  /** Holds an element (index < size, or inside head..tail for a deque). */
  used: boolean;
}

export interface ArrayListModel {
  kind: 'arraylist';
  size: number;
  /** elementData.length: 0 for `new ArrayList<>()` until the first add (then 10). */
  capacity: number;
  arrayId: string | null;
  slots: ArraySlot[];
  truncated: boolean;
}

export function arrayListModel(heap: Heap, o: HeapObject, slots: Slots): ArrayListModel | null {
  if (field(o, 'elementData') === undefined) return null;
  const arr = refField(heap, o, 'elementData');
  const size = intField(o, 'size') ?? 0;
  const els = arr?.elements ?? [];
  return {
    kind: 'arraylist',
    size,
    capacity: arr ? arrayLength(arr) : 0,
    arrayId: refId(field(o, 'elementData')),
    slots: els.map((v, index) => ({ index, slot: slots.add(`[${index}]`, v), used: index < size })),
    truncated: arr !== undefined && els.length < arrayLength(arr),
  };
}

export interface LinkedNode {
  id: string;
  item: Slot;
}

export interface LinkedListModel {
  kind: 'linkedlist';
  size: number;
  nodes: LinkedNode[];
  firstId: string | null;
  lastId: string | null;
  /** The walk from first stopped before `size` nodes (runner limits). */
  cut: boolean;
}

const MAX_NODES = 512;

export function linkedListModel(heap: Heap, o: HeapObject, slots: Slots): LinkedListModel | null {
  if (field(o, 'first') === undefined || field(o, 'last') === undefined) return null;
  const size = intField(o, 'size') ?? 0;
  const nodes: LinkedNode[] = [];
  const seen = new Set<string>();
  for (
    let n = refField(heap, o, 'first');
    n && !seen.has(n.id) && nodes.length < MAX_NODES;
    n = refField(heap, n, 'next')
  ) {
    seen.add(n.id);
    if (n.fields?.item === undefined) break; // stub
    nodes.push({ id: n.id, item: slots.add(`${n.id}.item`, field(n, 'item')) });
  }
  return {
    kind: 'linkedlist',
    size,
    nodes,
    firstId: refId(field(o, 'first')),
    lastId: refId(field(o, 'last')),
    cut: nodes.length < size,
  };
}

export interface ArrayDequeModel {
  kind: 'arraydeque';
  size: number;
  capacity: number;
  /** Index of the first element. */
  head: number;
  /** Index of the next free slot at the back. */
  tail: number;
  arrayId: string | null;
  slots: ArraySlot[];
  truncated: boolean;
}

export function arrayDequeModel(heap: Heap, o: HeapObject, slots: Slots): ArrayDequeModel | null {
  if (field(o, 'elements') === undefined || field(o, 'head') === undefined) return null;
  const arr = refField(heap, o, 'elements');
  const capacity = arr ? arrayLength(arr) : 0;
  const head = intField(o, 'head') ?? 0;
  const tail = intField(o, 'tail') ?? 0;
  const size = capacity === 0 ? 0 : (tail - head + capacity) % capacity;
  const inside = (i: number) => (i - head + capacity) % capacity < size;
  const els = arr?.elements ?? [];
  return {
    kind: 'arraydeque',
    size,
    capacity,
    head,
    tail,
    arrayId: refId(field(o, 'elements')),
    slots: els.map((v, index) => ({
      index,
      slot: slots.add(`[${index}]`, v),
      used: inside(index),
    })),
    truncated: els.length < capacity,
  };
}

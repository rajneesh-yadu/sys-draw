/**
 * J16 lessons play: every registry lesson replays step by step through the player and the memory
 * and console views, its predict-output answers are what the recorded run really printed, and
 * each Core lesson's narration claims hold at the step it is keyed to (so a re-record that shifts
 * step numbers fails here instead of narrating the wrong picture).
 */
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { Trace, Value } from '@/core';
import { registry } from '@/registry';
import { prepareTrace, stateAt, type ExecState } from '@/trace';
import {
  CollectionsView,
  ConsoleView,
  MemoryView,
  memoryModel,
  renderCollection,
  type CollectionModel,
} from './index';

afterEach(cleanup);

const traces = new Map<string, Trace>();
async function traceOf(id: string): Promise<Trace> {
  let t = traces.get(id);
  if (!t) {
    t = await registry.loadTrace(id);
    traces.set(id, t);
  }
  return t;
}
async function at(id: string, step: number): Promise<ExecState> {
  return stateAt(prepareTrace(await traceOf(id)), step);
}

/** Output lines without trailing spaces or trailing blank lines (quiz answers are written that way). */
const lines = (s: string) => s.replace(/[ \t]+$/gm, '').replace(/\n+$/, '');

/** A local of the top frame of the main thread. */
function local(s: ExecState, name: string): Value {
  const frames = s.stacks.get(s.step.threadId) ?? [];
  const v = frames[0]?.locals.find((l) => l.name === name)?.value;
  if (!v) throw new Error(`no local ${name} at step ${s.index}`);
  return v;
}
const ref = (v: Value) => (v.k === 'ref' ? v.id : undefined);
function field(s: ExecState, id: string | undefined, name: string): Value | undefined {
  return id === undefined ? undefined : s.heap.get(id)?.fields?.[name];
}
const prim = (v: Value | undefined) => (v?.k === 'prim' ? v.v : undefined);
const ofClass = (s: ExecState, cls: string) => [...s.heap.values()].filter((o) => o.cls === cls);

const lessons = registry.lessons();

describe('every lesson plays', () => {
  it.each(lessons.map((l) => [l.id, l]))('%s', async (id, lesson) => {
    const t = await traceOf(id);
    expect(t.outcome, id).toBe('ok');
    const p = prepareTrace(t);

    // Forward through every step, then each state rebuilt from scratch (as a scrub or step back
    // does) gives the same memory picture.
    let s: ExecState | null = null;
    const forward = [];
    for (let i = 0; i < t.steps.length; i++) {
      s = stateAt(p, i, s);
      forward.push(memoryModel(s));
    }
    expect(s!.stdout).toBe(t.stdout);
    for (let i = t.steps.length - 1; i >= 0; i--) {
      expect(memoryModel(stateAt(p, i)), `${id} step ${i}`).toEqual(forward[i]);
    }

    // The views render at every narrated step.
    for (const n of lesson.narration) {
      const exec = stateAt(p, n.step);
      const { unmount, getByTestId } = render(
        <>
          <MemoryView exec={exec} />
          <ConsoleView trace={t} exec={exec} />
          {lesson.track === 'collections' && <CollectionsView exec={exec} />}
        </>,
      );
      expect(getByTestId('memory-arrows')).toBeTruthy();
      unmount();
    }
  });
});

describe('lesson content', () => {
  it.each(lessons.map((l) => [l.id, l]))('%s has narration, 2 quizzes, 3 interview Qs', (_, l) => {
    expect(l.narration.length).toBeGreaterThanOrEqual(3);
    expect(l.predict?.length ?? 0).toBeGreaterThanOrEqual(2);
    expect(l.interviewQs.length).toBeGreaterThanOrEqual(3);
  });

  it('predict-output answers match what the recorded run printed', async () => {
    let checked = 0;
    for (const l of lessons) {
      const t = await traceOf(l.id);
      for (const q of l.predict ?? []) {
        if (q.kind !== 'predict-output' || q.files) continue;
        expect(lines(q.answer), q.id).toBe(lines(t.stdout));
        checked++;
      }
    }
    expect(checked).toBeGreaterThanOrEqual(lessons.length);
  });

  it('quiz ids are unique and named after their lesson', () => {
    const ids = lessons.flatMap((l) => (l.predict ?? []).map((q) => q.id));
    expect(new Set(ids).size).toBe(ids.length);
    for (const l of lessons) {
      for (const q of l.predict ?? []) expect(q.id).toMatch(`quiz.${l.id.split('.')[2]}-`);
    }
  });
});

describe('Core narration matches the trace', () => {
  it('primitives-vs-references: two locals, one Account', async () => {
    const id = 'lesson.core.primitives-vs-references';
    const s2 = await at(id, 2);
    expect([prim(local(s2, 'a')), prim(local(s2, 'b'))]).toEqual([10, 10]);
    const s3 = await at(id, 3);
    expect([prim(local(s3, 'a')), prim(local(s3, 'b'))]).toEqual([10, 20]);
    const s12 = await at(id, 12);
    expect(ref(local(s12, 'x'))).toBe(ref(local(s12, 'y')));
    expect(ofClass(s12, 'primitives.Account')).toHaveLength(1);
    expect(prim(field(s12, ref(local(s12, 'x')), 'balance'))).toBe(50);
  });

  it('stack-vs-heap: the frame is gone, the draft Order is collectable, the returned one is not', async () => {
    const id = 'lesson.core.stack-vs-heap';
    expect(prim(local(await at(id, 3), 'total'))).toBe(6);
    const s = await at(id, 22);
    expect(s.stacks.get(s.step.threadId)).toHaveLength(1);
    const orders = ofClass(s, 'stackheap.Order');
    expect(orders).toHaveLength(2);
    const kept = ref(local(s, 'order'));
    const draft = orders.find((o) => o.id !== kept)!.id;
    expect(s.collectable.has(draft)).toBe(true);
    expect(s.collectable.has(kept!)).toBe(false);
  });

  it('string-pool: literals and intern() share one pooled object, new String does not', async () => {
    const id = 'lesson.core.string-pool';
    const s = await at(id, 5);
    const [a, b, c, d, e] = ['a', 'b', 'c', 'd', 'e'].map((n) => ref(local(s, n)));
    expect(b).toBe(a);
    expect(d).toBe(a);
    expect(c).not.toBe(a);
    expect(s.heap.get(a!)?.interned).toBe(true);
    expect(s.heap.get(c!)?.interned).toBe(false);
    expect(s.heap.get(a!)?.text).toBe('java');
    expect(s.heap.get(e!)?.text).toBe('JAVA');
  });

  it('equals-vs-identity: c is a, b is another Book', async () => {
    const s = await at('lesson.core.equals-vs-identity', 15);
    const [a, b, c] = ['a', 'b', 'c'].map((n) => ref(local(s, n)));
    expect(c).toBe(a);
    expect(b).not.toBe(a);
    expect((await at('lesson.core.equals-vs-identity', 17)).step.event).toBe('call');
  });

  it('integer-cache: 127 is shared, 128 is not, e is a plain int', async () => {
    const s = await at('lesson.core.integer-cache', 5);
    expect(ref(local(s, 'a'))).toBe(ref(local(s, 'b')));
    expect(ref(local(s, 'c'))).not.toBe(ref(local(s, 'd')));
    expect(local(s, 'e')).toMatchObject({ k: 'prim', v: 128 });
  });

  it('static-vs-instance: one shared counter, one number per Ticket', async () => {
    const id = 'lesson.core.static-vs-instance';
    const issued = (s: ExecState) => prim(field(s, '@static:statics.Ticket', 'issued'));
    expect(issued(await at(id, 4))).toBe(0);
    expect(issued(await at(id, 9))).toBe(1);
    const s = await at(id, 20);
    expect(issued(s)).toBe(2);
    expect(prim(field(s, ref(local(s, 't1')), 'number'))).toBe(1);
    expect(prim(field(s, ref(local(s, 't2')), 'number'))).toBe(2);
  });

  it('final-keyword: the final field env is set at step 8 and beta is added at step 12', async () => {
    const id = 'lesson.core.final-keyword';
    const s8 = await at(id, 8);
    const settings = ofClass(s8, 'finals.Settings')[0]!;
    expect(s8.heap.get(ref(settings.fields!.env!)!)?.text).toBe('prod');
    const s12 = await at(id, 12);
    expect([...s12.heap.values()].some((o) => o.text === 'beta')).toBe(true);
    expect([...(await at(id, 11)).heap.values()].some((o) => o.text === 'beta')).toBe(false);
  });

  it('initialization-order: Child exists with size 0 before any constructor body runs', async () => {
    const id = 'lesson.core.initialization-order';
    const s18 = await at(id, 18);
    const child = ofClass(s18, 'initorder.Child')[0]!;
    expect(prim(child.fields!.size)).toBe(0);
    expect(s18.stdout).toBe('Base-static Child-static ');
    expect((await at(id, 34)).step).toMatchObject({ file: 'initorder/Child.java', line: 8 });
    expect((await at(id, 54)).stdout).not.toContain('static \nBase');
    expect((await at(id, 89)).stdout.match(/static/g)).toHaveLength(2);
  });

  it('exceptions-finally: finally prints before the caller sees the return value', async () => {
    const id = 'lesson.core.exceptions-finally';
    const s4 = await at(id, 4);
    expect(s4.step.line).toBe(12);
    expect(s4.stdout).toBe('');
    expect((await at(id, 5)).stdout).toBe('finally 42\n');
    expect((await at(id, 11)).step.event).toBe('exception');
    expect((await at(id, 14)).stdout).toBe('finally 42\n42\nbad: x\n');
  });

  it('checked-vs-unchecked: both failures leave the balance at 20', async () => {
    const id = 'lesson.core.checked-vs-unchecked';
    const balance = (s: ExecState) =>
      prim(field(s, ofClass(s, 'checked.Wallet')[0]!.id, 'balance'));
    expect(balance(await at(id, 14))).toBe(20);
    expect((await at(id, 25)).step.event).toBe('exception');
    expect((await at(id, 32)).step.event).toBe('exception');
    expect(balance(await at(id, 36))).toBe(20);
  });
});

// ---------- Collections track (J17a) ----------

/** A local of the bottom (main) frame of the main thread, wherever the program currently is. */
function mainLocal(s: ExecState, name: string): Value {
  const frames = s.stacks.get(s.step.threadId) ?? [];
  const v = frames[frames.length - 1]?.locals.find((l) => l.name === name)?.value;
  if (!v) throw new Error(`no main local ${name} at step ${s.index}`);
  return v;
}
/** The renderer model of the collection a main local refers to. */
function model<K extends CollectionModel['kind']>(
  s: ExecState,
  name: string,
  kind: K,
): Extract<CollectionModel, { kind: K }> {
  const o = s.heap.get(ref(mainLocal(s, name))!);
  const m = o ? renderCollection(s.heap, o)?.model : undefined;
  if (m?.kind !== kind) throw new Error(`${name} is not drawn as ${kind} at step ${s.index}`);
  return m as Extract<CollectionModel, { kind: K }>;
}
/** A boxed Integer/Double's value, or a String's text. */
function num(s: ExecState, v: Value | undefined): unknown {
  if (v?.k === 'prim') return v.v;
  const o = v?.k === 'ref' ? s.heap.get(v.id) : undefined;
  return o?.text ?? prim(o?.fields?.value);
}
/** The element values of an ArrayList-like object (elementData up to size). */
function elements(s: ExecState, listId: string | undefined): Value[] {
  const list = listId ? s.heap.get(listId) : undefined;
  const data = list && s.heap.get(ref(list.fields!.elementData!)!);
  return (data?.elements ?? []).slice(0, Number(prim(list?.fields?.size) ?? 0));
}
/** Keys of a LinkedHashMap in its linked (iteration) order. */
function linkedKeys(s: ExecState, mapId: string | undefined): unknown[] {
  const keys: unknown[] = [];
  const map = mapId ? s.heap.get(mapId) : undefined;
  for (let n = map?.fields?.head; n?.k === 'ref' && keys.length < 50;) {
    const e = s.heap.get(n.id);
    keys.push(num(s, e?.fields?.key));
    n = e?.fields?.after;
  }
  return keys;
}
const topMethod = (s: ExecState) => s.stacks.get(s.step.threadId)?.[0]?.method;

describe('Collections narration matches the trace', () => {
  it('arraylist-vs-linkedlist: capacity 0 → 10 → 15, front insert shifts, addFirst relinks', async () => {
    const id = 'lesson.collections.arraylist-vs-linkedlist';
    expect(model(await at(id, 1), 'array', 'arraylist').capacity).toBe(0);
    expect(model(await at(id, 3), 'array', 'arraylist')).toMatchObject({ size: 1, capacity: 10 });
    expect(model(await at(id, 21), 'array', 'arraylist')).toMatchObject({ size: 10, capacity: 10 });
    expect(model(await at(id, 23), 'array', 'arraylist')).toMatchObject({ size: 11, capacity: 15 });
    expect(model(await at(id, 25), 'linked', 'linkedlist').size).toBe(0);
    const s29 = await at(id, 29);
    expect(model(s29, 'linked', 'linkedlist').nodes.map((n) => num(s29, n.item.value))).toEqual([
      0, 1, 2, 3,
    ]);
    const s30 = await at(id, 30);
    expect(elements(s30, ref(mainLocal(s30, 'array'))).map((v) => num(s30, v))).toEqual([
      0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11,
    ]);
  });

  it('hashmap-internals: lazy table, replace, collision, resize at 13, treeify at 9 collisions', async () => {
    const id = 'lesson.collections.hashmap-internals';
    expect(model(await at(id, 1), 'stock', 'hash').capacity).toBe(0);
    const s2 = model(await at(id, 2), 'stock', 'hash');
    expect(s2).toMatchObject({ capacity: 16, threshold: 12, size: 1 });
    expect(s2.buckets.map((b) => b.index)).toEqual([1]);
    expect(model(await at(id, 4), 'stock', 'hash').size).toBe(2);
    expect(
      model(await at(id, 10), 'stock', 'hash').buckets.some((b) => b.entries.length === 2),
    ).toBe(true);
    expect(model(await at(id, 25), 'stock', 'hash')).toMatchObject({ capacity: 16, size: 12 });
    expect(model(await at(id, 26), 'stock', 'hash')).toMatchObject({
      capacity: 32,
      threshold: 24,
      size: 13,
    });
    const one = model(await at(id, 43), 'owners', 'hash');
    expect(one.capacity).toBe(64);
    expect(one.buckets.map((b) => [b.index, b.kind, b.entries.length])).toEqual([[42, 'chain', 1]]);
    const eight = model(await at(id, 211), 'owners', 'hash');
    expect(eight.buckets.map((b) => [b.index, b.kind, b.entries.length])).toEqual([
      [42, 'chain', 8],
    ]);
    const nine = model(await at(id, 245), 'owners', 'hash');
    expect(nine.buckets.map((b) => [b.index, b.kind, b.entries.length])).toEqual([[42, 'tree', 9]]);
    expect(nine.capacity).toBe(64);
  });

  it('hashset: duplicates rejected; Point lookup calls equals, Pixel lookup never does', async () => {
    const id = 'lesson.collections.hashset';
    expect(local(await at(id, 2), 'first')).toMatchObject({ v: true });
    expect(local(await at(id, 3), 'again')).toMatchObject({ v: false });
    const s28 = await at(id, 28);
    expect([s28.step.file, topMethod(s28)]).toEqual(['sets/Point.java', 'equals']);
    for (let i = 41; i <= 49; i++)
      expect(topMethod(await at(id, i)), `step ${i}`).not.toBe('equals');
    expect(local(await at(id, 49), 'lost')).toMatchObject({ v: false });
  });

  it('linkedhashmap-lru: get moves a to the tail, b is evicted, insertion order ignores get', async () => {
    const id = 'lesson.collections.linkedhashmap-lru';
    const entries = (s: ExecState) => ref(field(s, ref(mainLocal(s, 'cache')), 'entries')!);
    const s26 = await at(id, 26);
    expect(linkedKeys(s26, entries(s26))).toEqual(['a', 'b', 'c']);
    const s30 = await at(id, 30);
    expect(linkedKeys(s30, entries(s30))).toEqual(['b', 'c', 'a']);
    expect(num(await at(id, 36), local(await at(id, 36), 'eldest'))).toBe('b');
    const s39 = await at(id, 39);
    expect(linkedKeys(s39, entries(s39))).toEqual(['c', 'a', 'd']);
    const s50 = await at(id, 50);
    expect(linkedKeys(s50, ref(mainLocal(s50, 'insertion')))).toEqual(['z', 'y', 'x']);
  });

  it('treemap: 900 is the first root, rotation makes 1000 the root, 7 keys stay shallow', async () => {
    const id = 'lesson.collections.treemap';
    const rootKey = (s: ExecState) => {
      const m = model(s, 'slots', 'treemap');
      return num(s, field(s, m.rootId ?? undefined, 'key'));
    };
    expect(rootKey(await at(id, 4))).toBe(900);
    expect(rootKey(await at(id, 6))).toBe(900);
    expect(rootKey(await at(id, 8))).toBe(1000);
    const s16 = await at(id, 16);
    const m = model(s16, 'slots', 'treemap');
    expect(m.size).toBe(7);
    expect(m.tree.height).toBeLessThanOrEqual(4);
    const inOrder = [...m.tree.nodes].sort((a, b) => a.x - b.x).map((n) => num(s16, n.key.value));
    expect(inOrder).toEqual([900, 1000, 1100, 1200, 1300, 1400, 1500]);
  });

  it('priorityqueue: heap array is not sorted, poll sifts, reverse order is a max-heap', async () => {
    const id = 'lesson.collections.priorityqueue';
    const heapArray = (s: ExecState, name: string) => {
      const m = model(s, name, 'priorityqueue');
      return m.slots.slice(0, m.size).map((x) => num(s, x.slot.value));
    };
    expect(heapArray(await at(id, 6), 'tickets')).toEqual([3, 5]);
    expect(heapArray(await at(id, 14), 'tickets')).toEqual([1, 3, 2, 5, 9, 8]);
    const s19 = await at(id, 19);
    expect(heapArray(s19, 'tickets')[0]).toBe(2);
    expect(model(s19, 'tickets', 'priorityqueue').size).toBe(5);
    expect(heapArray(await at(id, 36), 'largest')[0]).toBe(8);
  });

  it('arraydeque: push wraps head to the end, tail wraps to 0, a full ring grows', async () => {
    const id = 'lesson.collections.arraydeque';
    expect(model(await at(id, 1), 'history', 'arraydeque')).toMatchObject({
      capacity: 17,
      head: 0,
    });
    expect(model(await at(id, 2), 'history', 'arraydeque').head).toBe(16);
    expect(model(await at(id, 4), 'history', 'arraydeque').head).toBe(14);
    expect(model(await at(id, 6), 'queue', 'arraydeque').capacity).toBe(5);
    expect(model(await at(id, 17), 'queue', 'arraydeque')).toMatchObject({ head: 2, tail: 4 });
    expect(model(await at(id, 18), 'queue', 'arraydeque')).toMatchObject({ head: 2, tail: 0 });
    expect(model(await at(id, 20), 'queue', 'arraydeque')).toMatchObject({
      capacity: 12,
      size: 5,
    });
  });

  it('fail-fast-iterators: modCount runs ahead, next() throws, iterator remove is safe', async () => {
    const id = 'lesson.collections.fail-fast-iterators';
    const orders = (s: ExecState) => s.heap.get(ref(mainLocal(s, 'orders'))!)!;
    expect(prim(orders(await at(id, 5)).fields!.modCount)).toBe(4);
    const s11 = await at(id, 11);
    expect([prim(orders(s11).fields!.modCount), prim(orders(s11).fields!.size)]).toEqual([5, 3]);
    expect((await at(id, 13)).step.event).toBe('exception');
    expect((await at(id, 15)).stdout).toBe('CME with 3 left\n');
    const s23 = await at(id, 23);
    expect(elements(s23, orders(s23).id).map((v) => num(s23, v))).toEqual(['paid', 'paid']);
    const s37 = await at(id, 37);
    expect(elements(s37, ref(mainLocal(s37, 'refunds'))).map((v) => num(s37, v))).toEqual([
      'paid',
      'refunded',
    ]);
  });

  it('comparable-vs-comparator: sort calls compareTo, then the comparator calls salary()', async () => {
    const id = 'lesson.collections.comparable-vs-comparator';
    expect(topMethod(await at(id, 30))).toBe('compareTo');
    expect((await at(id, 77)).stdout).toBe('Ravi Meera Asha\n');
    expect(ofClass(await at(id, 78), 'sorting.Employee')).toHaveLength(3);
    expect(topMethod(await at(id, 79))).toBe('salary');
    expect(topMethod(await at(id, 85))).toBe('name');
    expect((await at(id, 125)).stdout).toBe('Ravi Meera Asha\nAsha Meera Ravi\n');
  });

  it('generics-type-erasure: one ArrayList class, an Integer inside List<String>, CCE at the cast', async () => {
    const id = 'lesson.collections.generics-type-erasure';
    const s4 = await at(id, 4);
    const cls = (n: string) => s4.heap.get(ref(mainLocal(s4, n))!)!.cls;
    expect([cls('names'), cls('scores')]).toEqual(['java.util.ArrayList', 'java.util.ArrayList']);
    const s12 = await at(id, 12);
    expect(num(s12, field(s12, ref(mainLocal(s12, 'parcel')), 'value'))).toBe('books');
    const s19 = await at(id, 19);
    const els = elements(s19, ref(mainLocal(s19, 'names')));
    expect(els.map((v) => s19.heap.get(ref(v)!)?.cls)).toEqual([
      'java.lang.String',
      'java.lang.Integer',
    ]);
    expect((await at(id, 22)).step.event).toBe('exception');
  });

  it('wildcards-pecs: copy is shallow, the same total() reads Integers and Doubles', async () => {
    const id = 'lesson.collections.wildcards-pecs';
    const s30 = await at(id, 30);
    const ints = elements(s30, ref(mainLocal(s30, 'ints'))).map(ref);
    const all = elements(s30, ref(mainLocal(s30, 'all'))).map(ref);
    expect(ints).toHaveLength(3);
    expect(all).toEqual(ints);
    const s52 = await at(id, 52);
    expect([topMethod(s52), ref(local(s52, 'amounts'))]).toEqual([
      'total',
      ref(mainLocal(s52, 'ints')),
    ]);
    const s67 = await at(id, 67);
    expect(ref(local(s67, 'amounts'))).toBe(ref(mainLocal(s67, 'prices')));
    const s80 = await at(id, 80);
    expect(elements(s80, ref(mainLocal(s80, 'objects'))).map((v) => num(s80, v))).toEqual([1, 2]);
  });
});

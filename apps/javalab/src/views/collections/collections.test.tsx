import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { HeapObject, Value } from '@/core';
import { registry } from '@/registry';
import { prepareTrace, stateAt, type ExecState } from '@/trace';
import { MemoryView, memoryModel } from '../memory';
import {
  COLLECTION_MODELS,
  CollectionsView,
  collectionChange,
  inlineText,
  layoutTree,
  RENDERER_COMPONENTS,
  renderCollection,
  renderCollections,
  renderHints,
  type CollectionModel,
  type HashModel,
  type RenderedCollection,
  type TreeLayout,
} from '.';
import { fixtureTrace } from './fixtures';

// ---------- helpers ----------

/** Every step of a fixture as ExecState. */
function states(name: string): ExecState[] {
  const p = prepareTrace(fixtureTrace(name));
  const out: ExecState[] = [];
  let s: ExecState | null = null;
  for (let i = 0; i < p.trace.steps.length; i++) out.push((s = stateAt(p, i, s)));
  return out;
}

/** The collection a local variable of main points at, drawn. */
function local(s: ExecState, name: string): RenderedCollection | null {
  const main = [...s.stacks.values()].flatMap((f) => f).find((f) => f.method === 'main');
  const v = main?.locals.find((l) => l.name === name)?.value;
  if (v?.k !== 'ref') return null;
  const o = s.heap.get(v.id);
  return o ? renderCollection(s.heap, o) : null;
}

function model<K extends CollectionModel['kind']>(
  rc: RenderedCollection | null,
  kind: K,
): Extract<CollectionModel, { kind: K }> {
  expect(rc?.model.kind).toBe(kind);
  return rc!.model as Extract<CollectionModel, { kind: K }>;
}

/** Steps where the local `name` exists, with its model and the change since the step before. */
function timeline<K extends CollectionModel['kind']>(fixture: string, name: string, kind: K) {
  const ss = states(fixture);
  const out: { i: number; m: Extract<CollectionModel, { kind: K }>; note: string | null }[] = [];
  for (let i = 0; i < ss.length; i++) {
    const rc = local(ss[i]!, name);
    if (!rc) continue;
    const prev =
      i > 0
        ? (() => {
            const o = ss[i - 1]!.heap.get(rc.id);
            return o ? renderCollection(ss[i - 1]!.heap, o) : null;
          })()
        : null;
    out.push({ i, m: model(rc, kind), note: collectionChange(rc, prev).note });
  }
  return { ss, steps: out, last: out[out.length - 1]! };
}

const text = (s: ExecState, slot: { value: Value }) => inlineText(s.heap, slot.value);

/** Red-black rules: root black, no red node with a red child, same black count on every path. */
function checkRedBlack(t: TreeLayout) {
  const kids = new Map<string, string[]>();
  const parent = new Map<string, string>();
  for (const e of t.edges) {
    kids.set(e.from, [...(kids.get(e.from) ?? []), e.to]);
    parent.set(e.to, e.from);
  }
  const red = new Map(t.nodes.map((n) => [n.id, n.red]));
  const root = t.nodes.find((n) => !parent.has(n.id))!;
  expect(root.red, 'root is black').toBe(false);
  const heights = new Set<number>();
  const walk = (id: string, blacks: number) => {
    const b = blacks + (red.get(id) ? 0 : 1);
    const cs = kids.get(id) ?? [];
    for (const c of cs) {
      if (red.get(id)) expect(red.get(c), `red ${id} has a red child`).toBe(false);
      walk(c, b);
    }
    if (cs.length < 2) heights.add(b); // a null child ends a path here
  };
  walk(root.id, 0);
  expect(heights.size, 'black height').toBe(1);
}

const inOrder = (s: ExecState, t: TreeLayout) =>
  [...t.nodes].sort((a, b) => a.x - b.x).map((n) => text(s, n.key));

// ---------- registry ----------

describe('renderer registry', () => {
  it('every renderer entry names a component and a model', () => {
    const rs = registry.renderers();
    expect(rs.map((r) => r.id).sort()).toEqual([
      'renderer.arraydeque',
      'renderer.arraylist',
      'renderer.concurrenthashmap',
      'renderer.hashmap',
      'renderer.hashset',
      'renderer.linkedlist',
      'renderer.priorityqueue',
      'renderer.treemap',
    ]);
    for (const r of rs) {
      expect(RENDERER_COMPONENTS[r.component], r.id).toBeDefined();
      expect(COLLECTION_MODELS[r.component], r.id).toBeDefined();
    }
  });

  it('render hints list every matched class (sent to the runner)', () => {
    expect(renderHints()).toEqual([
      'java.util.ArrayDeque',
      'java.util.ArrayList',
      'java.util.HashMap',
      'java.util.HashSet',
      'java.util.LinkedList',
      'java.util.PriorityQueue',
      'java.util.TreeMap',
      'java.util.TreeSet',
      'java.util.concurrent.ConcurrentHashMap',
    ]);
  });
});

// ---------- J-F6: HashMap ----------

describe('HashMap renderer (J-F6)', () => {
  it('colliding keys share one bucket; the 9th collision turns it into a tree bin', () => {
    const { ss, steps, last } = timeline('hashmap-treeify', 'big', 'hash');
    expect(last.m.capacity).toBe(64);
    // up to 8 entries: one chain in bucket 7 (hash 7 & 63)
    for (const { m } of steps.filter((t) => t.m.size >= 2 && t.m.size <= 8)) {
      expect(m.buckets).toHaveLength(1);
      expect(m.buckets[0]).toMatchObject({ index: 7, kind: 'chain' });
      expect(m.buckets[0]!.entries).toHaveLength(m.size);
    }
    const nine = steps.find((t) => t.m.size === 9)!;
    expect(nine.note).toMatch(/^Treeified: bucket 7/);
    const bin = last.m.buckets[0]!;
    expect(bin).toMatchObject({ index: 7, kind: 'tree' });
    expect(bin.entries).toHaveLength(9);
    expect(bin.tree!.nodes).toHaveLength(9);
    checkRedBlack(bin.tree!);
    const s = ss[last.i]!;
    expect(bin.entries.map((e) => text(s, e.key))).toContain('Key(8)');
    expect(bin.entries.map((e) => text(s, e.value!))).toContain('"v8"');
  });

  it('a small table doubles instead of treeifying (fewer than 64 buckets)', () => {
    const { steps, last } = timeline('hashmap-treeify', 'small', 'hash');
    const nine = steps.find((t) => t.m.size === 9)!;
    expect(nine.note).toMatch(
      /^Resized: 16 → 32 buckets instead of turning a long chain into a tree/,
    );
    expect(last.m.capacity).toBe(32);
    expect(last.m.buckets).toHaveLength(1);
    expect(last.m.buckets[0]).toMatchObject({ index: 7, kind: 'chain' });
    expect(last.m.buckets[0]!.entries).toHaveLength(9);
  });

  it('resizes 16 → 32 when size passes the threshold, re-indexing every entry', () => {
    const { steps } = timeline('hashmap-resize', 'stock', 'hash');
    expect(steps.find((t) => t.note?.startsWith('First put'))?.m.capacity).toBe(16);
    const resized = steps.find((t) => t.note?.startsWith('Resized'))!;
    expect(resized.note).toMatch(/16 → 32 buckets because size 13 passed the threshold 12/);
    expect(resized.m).toMatchObject({ capacity: 32, threshold: 24, size: 13 });
    for (const { m } of steps) {
      for (const b of m.buckets)
        for (const e of b.entries) expect(e.hash & (m.capacity - 1)).toBe(b.index);
      expect(m.buckets.reduce((n, b) => n + b.entries.length, 0)).toBe(m.size);
    }
  });

  it('HashSet draws its inner HashMap, keys only, and hides the dummy value', () => {
    const { ss, last } = timeline('hashset', 'tags', 'hash');
    const s = ss[last.i]!;
    expect(last.m).toMatchObject({ variant: 'hashset', size: 3, capacity: 16 });
    const keys = last.m.buckets.flatMap((b) => b.entries.map((e) => text(s, e.key)));
    expect(keys.sort()).toEqual(['"java"', '"lld"', '"oop"']);
    expect(last.m.buckets.every((b) => b.entries.every((e) => e.value === undefined))).toBe(true);
    const all = renderCollections(s.heap);
    expect([...all.values()].map((c) => c.renderer.id)).toEqual(['renderer.hashset']);
  });

  it('ConcurrentHashMap: chains, a TreeBin and the size from baseCount + counter cells', () => {
    const { ss, last } = timeline('concurrenthashmap', 'same', 'hash');
    expect(last.m.variant).toBe('concurrent');
    expect(last.m.size).toBe(9);
    expect(last.m.sizeCtl).toBeGreaterThan(0);
    const bin = last.m.buckets[0]!;
    expect(bin.kind).toBe('tree');
    expect(bin.entries).toHaveLength(9);
    checkRedBlack(bin.tree!);
    const hits = local(ss[last.i]!, 'hits')!;
    const hm = hits.model as HashModel;
    expect(hm.size).toBe(2);
    expect(hm.buckets.flatMap((b) => b.entries.map((e) => text(ss[last.i]!, e.value!)))).toContain(
      '2',
    );
  });
});

// ---------- lists ----------

describe('list renderers', () => {
  it('ArrayList: capacity 0, then 10 on the first add, then 15 when the 11th arrives', () => {
    const { steps, last } = timeline('arraylist', 'scores', 'arraylist');
    expect(steps[0]!.m.capacity).toBe(0);
    expect(steps.find((t) => t.note?.startsWith('First add'))?.m.capacity).toBe(10);
    const grew = steps.find((t) => t.note?.startsWith('Grew'))!;
    expect(grew.note).toMatch(/10-slot array was full.*new array of 15/);
    expect(grew.m.size).toBe(11);
    expect(last.m).toMatchObject({ size: 10, capacity: 15 });
    expect(last.m.slots.filter((s) => s.used)).toHaveLength(10);
  });

  it('LinkedList: nodes in order from first to last', () => {
    const { ss, last } = timeline('linkedlist', 'line', 'linkedlist');
    const s = ss[last.i]!;
    expect(last.m.nodes.map((n) => text(s, n.item))).toEqual(['"vip"', '"ana"', '"ben"']);
    expect(last.m.firstId).toBe(last.m.nodes[0]!.id);
    expect(last.m.lastId).toBe(last.m.nodes[2]!.id);
    expect(last.m.cut).toBe(false);
  });

  it('ArrayDeque: addFirst wraps head to the end of the ring', () => {
    const { ss, steps, last } = timeline('arraydeque', 'deque', 'arraydeque');
    const wrapped = steps.find((t) => t.m.size === 4)!; // after addFirst("z")
    expect(wrapped.m.head).toBe(wrapped.m.capacity - 1);
    const s = ss[last.i]!;
    expect(last.m.size).toBe(3);
    const used = last.m.slots.filter((x) => x.used);
    expect(used.map((x) => text(s, x.slot)).sort()).toEqual(['"a"', '"b"', '"z"']);
  });
});

// ---------- trees ----------

describe('tree renderers', () => {
  it('TreeMap: sorted red-black tree, rebalanced by rotations', () => {
    const { ss, steps, last } = timeline('treemap', 'ranks', 'treemap');
    expect(steps.some((t) => t.note?.startsWith('Rebalanced'))).toBe(true);
    for (const { m } of steps) if (m.tree.nodes.length > 0) checkRedBlack(m.tree);
    expect(inOrder(ss[last.i]!, last.m.tree)).toEqual(['10', '20', '30', '50', '60', '70']);
    expect(last.m.tree.nodes.every((n) => n.value !== undefined)).toBe(true);
  });

  it('TreeSet: the keys of its TreeMap', () => {
    const { ss, last } = timeline('treemap', 'names', 'treemap');
    expect(last.m.variant).toBe('set');
    expect(inOrder(ss[last.i]!, last.m.tree)).toEqual(['"al"', '"mia"', '"zoe"']);
  });

  it('PriorityQueue: every parent is ≤ its children, head at [0]', () => {
    const { ss, steps, last } = timeline('priorityqueue', 'pq', 'priorityqueue');
    for (const { i, m } of steps) {
      const v = m.slots.slice(0, m.size).map((x) => Number(text(ss[i]!, x.slot)));
      for (let c = 1; c < v.length; c++) expect(v[(c - 1) >> 1]).toBeLessThanOrEqual(v[c]!);
      expect(m.tree.nodes).toHaveLength(m.size);
    }
    expect(text(ss[last.i]!, last.m.slots[0]!.slot)).toBe('3');
  });

  it('layoutTree: in-order x and depth', () => {
    const t = { a: ['b', 'c'], b: [null, null], c: [null, null] } as Record<
      string,
      (string | null)[]
    >;
    const s = { key: 'k', value: { k: 'null' } } as const;
    const l = layoutTree<string>(
      'a',
      (id) => id,
      (id) => [t[id]![0]!, t[id]![1]!] as [string | null, string | null],
      (id) => ({ id, red: false, key: s }),
    );
    expect(l.nodes.map((n) => [n.id, n.x, n.depth])).toEqual([
      ['b', 0, 1],
      ['a', 1, 0],
      ['c', 2, 1],
    ]);
    expect(l.height).toBe(2);
  });
});

// ---------- memory view ----------

describe('memory view with renderers', () => {
  const lastState = (name: string) => {
    const ss = states(name);
    return ss[ss.length - 2]!; // the last step still inside main
  };

  it('hides internals and in-place values; the local points at the drawn map', () => {
    const s = lastState('hashmap-treeify');
    const m = memoryModel(s);
    const drawn = m.heap.filter((o) => o.collection);
    expect(drawn.map((o) => o.collection!.renderer.id)).toEqual([
      'renderer.hashmap',
      'renderer.hashmap',
    ]);
    const live = m.heap.filter((o) => !o.collectable);
    expect(live.some((o) => o.object.cls.startsWith('java.util.HashMap$'))).toBe(false);
    expect(live.some((o) => o.object.cls === 'demo.Collisions$Key')).toBe(false); // drawn as Key(3)
    const big = drawn[0]!.id;
    expect(m.arrows.some((a) => a.from.endsWith('/big') && a.to === big)).toBe(true);

    const raw = memoryModel(s, { raw: 'all' });
    expect(raw.heap.some((o) => o.collection)).toBe(false);
    expect(
      raw.heap.some((o) => o.object.cls === 'java.util.HashMap$TreeNode' && !o.collectable),
    ).toBe(true);
    expect(memoryModel(s, { raw: new Set([big]) }).heap.filter((o) => o.collection)).toHaveLength(
      1,
    );
  });

  it('a summary-only map (no render hints) stays raw fields', () => {
    const map: HeapObject = {
      id: '@1',
      cls: 'java.util.HashMap',
      kind: 'object',
      renderHint: 'java.util.HashMap',
      fields: { one: { k: 'prim', type: 'int', v: 1 } },
    };
    expect(renderCollection(new Map([['@1', map]]), map)).toBeNull();
  });

  it('draws buckets in the memory view; Raw fields switches back to real fields', () => {
    const ss = states('hashmap-resize');
    const i = ss.length - 2;
    render(<MemoryView exec={ss[i]!} prev={ss[i - 1]!} />);
    const heap = screen.getByTestId('band-heap');
    expect(heap.querySelector('[data-collection="renderer.hashmap"]')).not.toBeNull();
    expect(within(heap).getByLabelText('Bucket table').children).toHaveLength(32);
    expect(within(heap).getByText('"quince"')).toBeTruthy();
    expect(heap.querySelector('[data-cell-key$=".table"]')).toBeNull();

    fireEvent.click(within(heap).getByLabelText('Raw fields'));
    expect(heap.querySelector('[data-collection]')).toBeNull();
    expect(heap.querySelector('[data-cell-key$=".table"]')).not.toBeNull();
    fireEvent.click(within(heap).getByLabelText('Raw fields'));

    fireEvent.click(within(heap).getByRole('button', { name: 'raw fields' }));
    expect(heap.querySelector('[data-collection]')).toBeNull();
    fireEvent.click(within(heap).getByRole('button', { name: 'drawn' }));
    expect(heap.querySelector('[data-collection]')).not.toBeNull();
  });

  it('shows the resize note and moved entries at the resize step', () => {
    const ss = states('hashmap-resize');
    const i = ss.findIndex((s, k) => {
      const rc = local(s, 'stock');
      const p = k > 0 ? local(ss[k - 1]!, 'stock') : null;
      return rc && collectionChange(rc, p).note?.startsWith('Resized');
    });
    render(<MemoryView exec={ss[i]!} prev={ss[i - 1]!} />);
    expect(screen.getByRole('status').textContent).toMatch(/Resized: 16 → 32/);
    expect(document.querySelectorAll('[data-changed]').length).toBeGreaterThan(0);
  });

  it('Collections tab draws every live collection', () => {
    const ss = states('treemap');
    render(<CollectionsView exec={ss[ss.length - 2]!} />);
    const view = screen.getByTestId('collections-view');
    expect(view.querySelectorAll('[data-collection="renderer.treemap"]')).toHaveLength(2);
    const nodes = view.querySelectorAll('[data-tree-node]');
    expect(nodes.length).toBe(9);
    expect(view.querySelectorAll('[data-color="red"]').length).toBeGreaterThan(0);
  });
});

describe('inlineText', () => {
  it('writes small values in place and leaves other objects to arrows', () => {
    const heap = new Map<string, HeapObject>([
      ['@1', { id: '@1', cls: 'java.lang.String', kind: 'string', text: 'hi' }],
      [
        '@2',
        {
          id: '@2',
          cls: 'java.lang.Integer',
          kind: 'boxed',
          fields: { value: { k: 'prim', type: 'int', v: 5 } },
        },
      ],
      [
        '@3',
        {
          id: '@3',
          cls: 'demo.Spot',
          kind: 'object',
          fields: {
            a: { k: 'prim', type: 'int', v: 1 },
            b: { k: 'prim', type: 'int', v: 2 },
            c: { k: 'prim', type: 'int', v: 3 },
            d: { k: 'prim', type: 'int', v: 4 },
          },
        },
      ],
      [
        '@4',
        {
          id: '@4',
          cls: 'demo.Color',
          kind: 'object',
          fields: { name: { k: 'ref', id: '@5' }, ordinal: { k: 'prim', type: 'int', v: 0 } },
        },
      ],
      ['@5', { id: '@5', cls: 'java.lang.String', kind: 'string', text: 'RED' }],
    ]);
    expect(inlineText(heap, { k: 'ref', id: '@1' })).toBe('"hi"');
    expect(inlineText(heap, { k: 'ref', id: '@2' })).toBe('5');
    expect(inlineText(heap, { k: 'ref', id: '@3' })).toBeNull();
    expect(inlineText(heap, { k: 'ref', id: '@4' })).toBe('RED');
    expect(inlineText(heap, { k: 'null' })).toBe('null');
  });
});

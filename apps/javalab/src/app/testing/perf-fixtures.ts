/**
 * Performance fixtures (J21): a 50,000-step trace and a 2,000-line project, built in code so no
 * multi-megabyte file is committed. The trace is shaped like a real runner trace: two threads, a
 * shop that keeps adding Items to an ArrayList (with its backing array, renderer hint and all),
 * calls and returns, a monitor taken and released, objects that become collectable and are
 * collected, console output, and a full snapshot every TRACE_SNAPSHOT_INTERVAL steps.
 */
import {
  TRACE_SNAPSHOT_INTERVAL,
  type Frame,
  type HeapObject,
  type SourceFile,
  type Step,
  type ThreadState,
  type Trace,
  type Value,
} from '@/core';

const MAIN_SRC = `package shop;

public class Main {
    public static void main(String[] args) throws Exception {
        Cart cart = new Cart();
        Thread auditor = new Thread(new Auditor(cart), "auditor");
        auditor.start();
        for (int k = 0; ; k++) {
            cart.add(new Item(k, k % 7 + 1));
            if (k % 50 == 49) {
                System.out.println("total=" + cart.total());
                cart.clear();
            }
        }
    }
}
`;
const CART_SRC = `package shop;

import java.util.ArrayList;
import java.util.List;

public class Cart {
    private final List<Item> items = new ArrayList<>();

    public synchronized boolean add(Item item) {
        return items.add(item);
    }

    public synchronized int total() {
        int sum = 0;
        for (Item i : items) sum += i.price();
        return sum;
    }

    public synchronized void clear() {
        items.clear();
    }
}
`;
const ITEM_SRC = `package shop;

public record Item(int id, int price) {}
`;
const AUDITOR_SRC = `package shop;

public class Auditor implements Runnable {
    private final Cart cart;

    public Auditor(Cart cart) {
        this.cart = cart;
    }

    @Override
    public void run() {
        while (true) {
            cart.total();
        }
    }
}
`;

export const PERF_TRACE_FILES: SourceFile[] = [
  { path: 'shop/Main.java', content: MAIN_SRC },
  { path: 'shop/Cart.java', content: CART_SRC },
  { path: 'shop/Item.java', content: ITEM_SRC },
  { path: 'shop/Auditor.java', content: AUDITOR_SRC },
];

const int = (v: number): Value => ({ k: 'prim', type: 'int', v });
const ref = (id: string): Value => ({ k: 'ref', id });

/** A 50,000-step (by default) trace of the shop program above. */
export function perfTrace(steps = 50_000): Trace {
  const heap = new Map<string, HeapObject>();
  const stacks = new Map<number, Frame[]>();
  let threads: ThreadState[] = [{ id: 1, name: 'main', state: 'RUNNABLE', holds: [] }];
  const out: Step[] = [];
  let nextId = 10;

  const put = (o: HeapObject, changes: Record<string, HeapObject | null>) => {
    heap.set(o.id, o);
    changes[o.id] = o;
  };
  const items: string[] = [];
  const listObj = (): HeapObject => ({
    id: '@list',
    cls: 'java.util.ArrayList',
    kind: 'object',
    renderHint: 'java.util.ArrayList',
    fields: { size: int(items.length), modCount: int(nextId), elementData: ref('@data') },
  });
  const dataObj = (): HeapObject => {
    const cap = Math.max(10, items.length);
    const elements: Value[] = Array.from({ length: cap }, (_, i) =>
      i < items.length ? ref(items[i]!) : { k: 'null' },
    );
    return { id: '@data', cls: 'java.lang.Object[]', kind: 'array', elements };
  };
  const mainFrame = (line: number, k: number): Frame => ({
    method: 'main',
    cls: 'shop.Main',
    line,
    locals: [
      { name: 'args', type: 'String[]', value: ref('@args') },
      { name: 'cart', type: 'Cart', value: ref('@cart') },
      { name: 'auditor', type: 'Thread', value: ref('@auditor') },
      { name: 'k', type: 'int', value: int(k) },
    ],
  });
  const cartFrame = (method: string, line: number, extra: Frame['locals'] = []): Frame => ({
    method,
    cls: 'shop.Cart',
    line,
    thisRef: '@cart',
    locals: [{ name: 'this', type: 'Cart', value: ref('@cart') }, ...extra],
  });
  const auditorFrames = (line: number, inTotal: boolean): Frame[] => [
    ...(inTotal ? [cartFrame('total', line, [{ name: 'sum', type: 'int', value: int(0) }])] : []),
    {
      method: 'run',
      cls: 'shop.Auditor',
      line: inTotal ? 13 : 12,
      thisRef: '@aud',
      locals: [{ name: 'this', type: 'Auditor', value: ref('@aud') }],
    },
  ];

  // initial heap
  const init: Record<string, HeapObject | null> = {};
  put({ id: '@args', cls: 'java.lang.String[]', kind: 'array', elements: [] }, init);
  put({ id: '@cart', cls: 'shop.Cart', kind: 'object', fields: { items: ref('@list') } }, init);
  put(listObj(), init);
  put(dataObj(), init);
  put({ id: '@aud', cls: 'shop.Auditor', kind: 'object', fields: { cart: ref('@cart') } }, init);
  put(
    { id: '@auditor', cls: 'java.lang.Thread', kind: 'object', fields: { name: ref('@tname') } },
    init,
  );
  put({ id: '@tname', cls: 'java.lang.String', kind: 'string', text: 'auditor' }, init);
  stacks.set(1, [mainFrame(5, 0)]);

  /** Emit one step: a snapshot every interval (full state), else the diff. */
  const emit = (
    s: Omit<Step, 'i' | 'snapshot' | 'stacks'> & { frames?: Frame[] },
    changes: Record<string, HeapObject | null> = {},
  ) => {
    const i = out.length;
    if (s.frames) stacks.set(s.threadId, s.frames);
    if (i % TRACE_SNAPSHOT_INTERVAL === 0) {
      out.push({
        threadId: s.threadId,
        file: s.file,
        line: s.line,
        event: s.event,
        ...(s.lock ? { lock: s.lock } : {}),
        ...(s.stdoutAppend ? { stdoutAppend: s.stdoutAppend } : {}),
        ...(s.returnValue ? { returnValue: s.returnValue } : {}),
        i,
        snapshot: true,
        threads,
        stacks: [...stacks].map(([threadId, frames]) => ({ threadId, frames })),
        heapChanges: Object.fromEntries(heap),
      });
    } else {
      out.push({
        ...s,
        i,
        ...(Object.keys(changes).length ? { heapChanges: changes } : {}),
      });
    }
  };

  emit({ threadId: 1, file: 'shop/Main.java', line: 5, event: 'thread-start', threads }, init);
  let k = 0;
  let auditorStarted = false;
  while (out.length < steps) {
    if (!auditorStarted && out.length > 20) {
      auditorStarted = true;
      threads = [...threads, { id: 2, name: 'auditor', state: 'RUNNABLE', holds: [] }];
      emit({
        threadId: 2,
        file: 'shop/Auditor.java',
        line: 12,
        event: 'thread-start',
        threads,
        frames: auditorFrames(12, false),
      });
      continue;
    }
    // main: cart.add(new Item(k, ...))
    const itemId = `@${nextId++}`;
    const c1: Record<string, HeapObject | null> = {};
    put(
      {
        id: itemId,
        cls: 'shop.Item',
        kind: 'object',
        fields: { id: int(k), price: int((k % 7) + 1) },
      },
      c1,
    );
    emit(
      { threadId: 1, file: 'shop/Main.java', line: 9, event: 'line', frames: [mainFrame(9, k)] },
      c1,
    );
    threads = threads.map((t) => (t.id === 1 ? { ...t, holds: ['@cart'] } : t));
    emit({
      threadId: 1,
      file: 'shop/Cart.java',
      line: 10,
      event: 'call',
      threads,
      frames: [
        cartFrame('add', 10, [{ name: 'item', type: 'Item', value: ref(itemId) }]),
        mainFrame(9, k),
      ],
    });
    items.push(itemId);
    const c2: Record<string, HeapObject | null> = {};
    put(listObj(), c2);
    put(dataObj(), c2);
    emit({ threadId: 1, file: 'shop/Cart.java', line: 10, event: 'line' }, c2);
    threads = threads.map((t) => (t.id === 1 ? { ...t, holds: [] } : t));
    emit({
      threadId: 1,
      file: 'shop/Main.java',
      line: 9,
      event: 'return',
      returnValue: { k: 'prim', type: 'boolean', v: true },
      threads,
      frames: [mainFrame(9, k)],
    });
    // the auditor contends for the cart's monitor now and then
    if (auditorStarted && k % 5 === 0) {
      threads = threads.map((t) =>
        t.id === 2 ? { ...t, state: 'RUNNABLE' as const, holds: ['@cart'] } : t,
      );
      emit({
        threadId: 2,
        file: 'shop/Cart.java',
        line: 15,
        event: 'lock-acquire',
        lock: '@cart',
        threads,
        frames: auditorFrames(15, true),
      });
      threads = threads.map((t) => (t.id === 2 ? { ...t, holds: [] } : t));
      emit({
        threadId: 2,
        file: 'shop/Auditor.java',
        line: 12,
        event: 'lock-release',
        lock: '@cart',
        threads,
        frames: auditorFrames(12, false),
      });
    }
    if (k % 50 === 49) {
      const total = items.reduce(
        (s, id) => s + ((heap.get(id)?.fields?.price as { v: number }).v ?? 0),
        0,
      );
      emit({
        threadId: 1,
        file: 'shop/Main.java',
        line: 11,
        event: 'line',
        frames: [mainFrame(11, k)],
        stdoutAppend: `total=${total}\n`,
      });
      // clear(): the items become collectable; collect the previous batch
      const dropped = items.splice(0);
      const c3: Record<string, HeapObject | null> = {};
      put(listObj(), c3);
      put(dataObj(), c3);
      emit(
        {
          threadId: 1,
          file: 'shop/Main.java',
          line: 12,
          event: 'line',
          frames: [mainFrame(12, k)],
        },
        c3,
      );
      const c4: Record<string, HeapObject | null> = {};
      for (const id of dropped) {
        heap.delete(id);
        c4[id] = null;
      }
      emit(
        { threadId: 1, file: 'shop/Main.java', line: 8, event: 'gc', frames: [mainFrame(8, k)] },
        c4,
      );
    }
    k++;
  }
  out.length = steps;
  return {
    version: 1,
    source: 'recorded',
    files: PERF_TRACE_FILES,
    mainClass: 'shop.Main',
    steps: out,
    stdout: out.map((s) => s.stdoutAppend ?? '').join(''),
    stderr: '',
    outcome: 'step-limit',
  };
}

/** One class of the 2,000-line project: fields, collections, calls to the next class. */
function perfClass(pkg: string, i: number, n: number, methods: number): string {
  const next = `C${(i + 1) % n}`;
  let s = `package ${pkg};\n\nimport java.util.ArrayList;\nimport java.util.HashMap;\nimport java.util.List;\nimport java.util.Map;\n\n`;
  s += `/** Generated class ${i} of ${n}. */\npublic class C${i} {\n`;
  s += `    private final List<${next}> peers = new ArrayList<>();\n`;
  s += `    private final Map<String, Integer> counts = new HashMap<>();\n`;
  s += `    private int count;\n\n    public C${i}() {}\n\n`;
  for (let m = 0; m < methods; m++) {
    s += `    public int step${m}(int a, ${next} other) {\n`;
    s += `        int x = a + ${m};\n`;
    s += `        for (int k = 0; k < a; k++) {\n`;
    s += `            if (k % 2 == 0 && other != null) {\n                x += other.step${m}(k, null);\n`;
    s += `            } else {\n                peers.add(other);\n                counts.merge("k" + k, 1, Integer::sum);\n            }\n        }\n`;
    s += `        count++;\n        return x * 2;\n    }\n\n`;
  }
  s += `    public int count() {\n        return count;\n    }\n`;
  return `${s}}\n`;
}

/** A 20-file project of just over `lines` lines (default 2,000). */
export function perfProject(lines = 2_000): SourceFile[] {
  const n = 20;
  for (let methods = 1; ; methods++) {
    const files = Array.from({ length: n }, (_, i) => ({
      path: `perf/C${i}.java`,
      content: perfClass('perf', i, n, methods),
    }));
    if (lineCount(files) >= lines) return files;
  }
}

export const lineCount = (files: readonly SourceFile[]) =>
  files.reduce((t, f) => t + f.content.split('\n').length, 0);

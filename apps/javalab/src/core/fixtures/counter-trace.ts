/**
 * Fixture: a hand-written 40-step trace of a small program (two Counter objects, an alias that
 * orphans one of them, a loop, getters, two println calls). It exercises snapshot + diff steps,
 * call/return with return values, interned vs new strings, static fields and a collectable object.
 * Used by schema tests now and by the trace player and memory view (J08).
 */
import type { Frame, HeapObject, SourceFile, Step, ThreadState, Trace, Value } from '../schemas';

const MAIN = `package demo;

public class Main {
    public static void main(String[] args) {
        Counter a = new Counter("clicks");
        Counter b = new Counter("temp");
        b = a;
        for (int k = 0; k < 5; k++) {
            a.increment();
        }
        System.out.println(a.getName() + "=" + a.getCount());
        System.out.println("created " + Counter.created);
    }
}
`;

const COUNTER = `package demo;

public class Counter {
    static int created = 0;

    private final String name;
    private int count;

    public Counter(String name) {
        this.name = name;
        created++;
    }

    public void increment() {
        count++;
    }

    public String getName() {
        return name;
    }

    public int getCount() {
        return count;
    }
}
`;

export const counterFiles: SourceFile[] = [
  { path: 'demo/Main.java', content: MAIN },
  { path: 'demo/Counter.java', content: COUNTER },
];

const M = 'demo/Main.java';
const C = 'demo/Counter.java';
const STATICS = '@static:demo.Counter';

const int = (v: number): Value => ({ k: 'prim', type: 'int', v });
const ref = (id: string): Value => ({ k: 'ref', id });
const local = (name: string, type: string, value: Value) => ({ name, type, value });

/** main's frame; locals after `args` in declaration order. */
function main(line: number, a?: string, b?: string, k?: number): Frame {
  const locals = [local('args', 'String[]', ref('@1'))];
  if (a !== undefined) locals.push(local('a', 'Counter', ref(a)));
  if (b !== undefined) locals.push(local('b', 'Counter', ref(b)));
  if (k !== undefined) locals.push(local('k', 'int', int(k)));
  return { method: 'main', cls: 'demo.Main', line, locals };
}
const ctor = (line: number, self: string, name: string): Frame => ({
  method: '<init>',
  cls: 'demo.Counter',
  line,
  locals: [local('name', 'String', ref(name))],
  thisRef: self,
});
const method = (name: string, line: number, self: string): Frame => ({
  method: name,
  cls: 'demo.Counter',
  line,
  locals: [],
  thisRef: self,
});

const counter = (id: string, name: string | null, count: number): HeapObject => ({
  id,
  cls: 'demo.Counter',
  kind: 'object',
  fields: { name: name === null ? { k: 'null' } : ref(name), count: int(count) },
});
const str = (id: string, text: string, interned: boolean): HeapObject => ({
  id,
  cls: 'java.lang.String',
  kind: 'string',
  text,
  interned,
});
const statics = (created: number): HeapObject => ({
  id: STATICS,
  cls: 'demo.Counter',
  kind: 'class-static',
  fields: { created: int(created) },
});
const args: HeapObject = { id: '@1', cls: 'java.lang.String[]', kind: 'array', elements: [] };
const heap = (...objects: HeapObject[]) => Object.fromEntries(objects.map((o) => [o.id, o]));

const running: ThreadState = { id: 1, name: 'main', state: 'RUNNABLE', holds: [] };

type Draft = Omit<Step, 'i' | 'threadId'>;

const loop: Draft[] = [0, 1, 2, 3, 4].flatMap((k): Draft[] => [
  { file: M, line: 9, event: 'line', frames: [main(9, '@2', '@2', k)] },
  {
    file: C,
    line: 15,
    event: 'call',
    frames: [method('increment', 15, '@2'), main(9, '@2', '@2', k)],
  },
  {
    file: C,
    line: 16,
    event: 'return',
    frames: [method('increment', 16, '@2'), main(9, '@2', '@2', k)],
    heapChanges: heap(counter('@2', '@3', k + 1)),
  },
  { file: M, line: 8, event: 'line', frames: [main(8, '@2', '@2', k)] },
]);

const drafts: Draft[] = [
  {
    file: M,
    line: 5,
    event: 'thread-start',
    snapshot: true,
    threads: [running],
    stacks: [{ threadId: 1, frames: [main(5)] }],
    heapChanges: heap(args),
    note: 'main starts with only the args array on the heap.',
  },
  { file: M, line: 5, event: 'line' },
  {
    file: C,
    line: 10,
    event: 'call',
    frames: [ctor(10, '@2', '@3'), main(5)],
    heapChanges: heap(statics(0), counter('@2', null, 0), str('@3', 'clicks', true)),
    note: '`new` allocates the object first (fields at defaults), then runs the constructor.',
  },
  {
    file: C,
    line: 11,
    event: 'line',
    frames: [ctor(11, '@2', '@3'), main(5)],
    heapChanges: heap(counter('@2', '@3', 0)),
  },
  {
    file: C,
    line: 12,
    event: 'return',
    frames: [ctor(12, '@2', '@3'), main(5)],
    heapChanges: heap(statics(1)),
  },
  { file: M, line: 6, event: 'line', frames: [main(6, '@2')] },
  {
    file: C,
    line: 10,
    event: 'call',
    frames: [ctor(10, '@4', '@5'), main(6, '@2')],
    heapChanges: heap(counter('@4', null, 0), str('@5', 'temp', true)),
  },
  {
    file: C,
    line: 11,
    event: 'line',
    frames: [ctor(11, '@4', '@5'), main(6, '@2')],
    heapChanges: heap(counter('@4', '@5', 0)),
  },
  {
    file: C,
    line: 12,
    event: 'return',
    frames: [ctor(12, '@4', '@5'), main(6, '@2')],
    heapChanges: heap(statics(2)),
  },
  { file: M, line: 7, event: 'line', frames: [main(7, '@2', '@4')] },
  {
    file: M,
    line: 8,
    event: 'line',
    frames: [main(8, '@2', '@2')],
    note: 'a and b now point at the same object; the "temp" counter is unreachable (collectable).',
  },
  ...loop,
  {
    file: M,
    line: 11,
    event: 'line',
    snapshot: true,
    threads: [running],
    stacks: [{ threadId: 1, frames: [main(11, '@2', '@2')] }],
    heapChanges: heap(
      args,
      statics(2),
      counter('@2', '@3', 5),
      str('@3', 'clicks', true),
      counter('@4', '@5', 0),
      str('@5', 'temp', true),
    ),
  },
  {
    file: C,
    line: 19,
    event: 'call',
    frames: [method('getName', 19, '@2'), main(11, '@2', '@2')],
  },
  { file: C, line: 19, event: 'return', returnValue: ref('@3') },
  {
    file: C,
    line: 23,
    event: 'call',
    frames: [method('getCount', 23, '@2'), main(11, '@2', '@2')],
  },
  { file: C, line: 23, event: 'return', returnValue: int(5) },
  {
    file: M,
    line: 12,
    event: 'line',
    frames: [main(12, '@2', '@2')],
    heapChanges: heap(str('@6', 'clicks=5', false)),
    stdoutAppend: 'clicks=5\n',
    note: 'Concatenation builds a new String at run time: it is not in the pool.',
  },
  {
    file: M,
    line: 13,
    event: 'line',
    frames: [main(13, '@2', '@2')],
    heapChanges: heap(str('@7', 'created ', true), str('@8', 'created 2', false)),
    stdoutAppend: 'created 2\n',
  },
  { file: M, line: 13, event: 'return' },
  {
    file: M,
    line: 13,
    event: 'thread-end',
    frames: [],
    threads: [{ ...running, state: 'TERMINATED' }],
  },
];

export const counterTrace: Trace = {
  version: 1,
  source: 'recorded',
  files: counterFiles,
  mainClass: 'demo.Main',
  steps: drafts.map((d, i) => ({ i, threadId: 1, ...d })),
  stdout: 'clicks=5\ncreated 2\n',
  stderr: '',
  outcome: 'ok',
};

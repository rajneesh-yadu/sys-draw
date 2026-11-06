/**
 * Sequence model: lifelines, messages and activation bars derived from a whole trace (J11).
 * Pure; one pass over the steps (frames + heap classes only, no full state rebuild).
 *
 * How steps become messages (runner semantics, TRACE-AND-RUNNER.md "Runner implementation notes"):
 * - `call` pushes a frame: a call arrow from the caller's lifeline to the callee's. A constructor
 *   (`<init>`) on a new object is a «create» arrow; `<init>` on the same object is `super(…)`.
 * - `return` pops it: a dashed return arrow with the returned value.
 * - `exception` puts a red marker on the throwing lifeline (with its stack). Frames that leave
 *   after it — a `return` before any line runs, or a stack that is simply shorter on the next
 *   step — become red "throws" arrows back to the caller. A `line` step means it was caught.
 * - `thread-start` of a thread other than the first is a "found" message into its first frame.
 * - Lifelines: one per object (`thisRef`), one per class for static code. Order of first sight.
 * - JDK calls: frames of classes outside the trace's files. Collapsed (default) they draw no
 *   lifeline and their callbacks into user code come from the nearest visible caller.
 */
import {
  fileOfClass,
  type Frame,
  type HeapObject,
  type Step,
  type Trace,
  type Value,
} from '@/core';
import { objectPreview, primitiveText, shortClass } from '../format';

export type MessageKind = 'call' | 'create' | 'return' | 'throw' | 'exception' | 'start';

export interface Lifeline {
  /** `@5` for an object, `class:<fqn>` for static code. */
  id: string;
  /** Short runtime class name (`Car`, not the declaring `Vehicle`). */
  cls: string;
  kind: 'object' | 'class';
  /** Heap id for object lifelines. */
  ref?: string;
  /** The lifeline whose code started the run (main, or the traced test). */
  client: boolean;
  /** False for JDK / library classes (only drawn when JDK calls are not collapsed). */
  user: boolean;
  /** Row of the «create» message, when the object was created during the trace. */
  createdRow?: number;
}

export interface SeqMessage {
  /** Index in `messages`; one row per message, top to bottom. */
  row: number;
  kind: MessageKind;
  /** Lifeline ids. `from` is '' for a found message (`start`). */
  from: string;
  to: string;
  self: boolean;
  /** Step the player jumps to when the arrow is clicked. */
  step: number;
  threadId: number;
  file: string;
  line: number;
  /** Short text drawn on the arrow. */
  label: string;
  /** Longer text (named arguments, full value) for the tooltip and details line. */
  detail: string;
  /** Return / throw: the row of the call it ends. */
  callRow?: number;
  /** Exception / throw: the stack at the throw, innermost first ("ParkingLot.park (ParkingLot.java:21)"). */
  stack?: string[];
  /** Exception markers: caught somewhere in user code. */
  caught?: boolean;
}

export interface Activation {
  lifeline: string;
  threadId: number;
  /** Rows covered, inclusive. */
  from: number;
  to: number;
  /** Nesting on the same lifeline (0 = outermost), so self-calls stack to the right. */
  level: number;
}

export interface SequenceModel {
  lifelines: Lifeline[];
  messages: SeqMessage[];
  activations: Activation[];
  /** Threads that sent at least one message, in id order. */
  threads: { id: number; name: string }[];
  /** Calls into JDK frames left out because JDK calls are collapsed. */
  hiddenCalls: number;
}

export interface SequenceOptions {
  /** Hide calls into classes that aren't in the trace's files. Default true. */
  collapseJdk?: boolean;
}

interface Open {
  /** Lifeline id, or null for a hidden (collapsed JDK) frame. */
  lifeline: string | null;
  callRow: number;
  activation: Activation | null;
  method: string;
}

interface Pending {
  type: string;
  stack: string[];
}

const MAX_LABEL = 48;

export function buildSequence(trace: Trace, options: SequenceOptions = {}): SequenceModel {
  const collapse = options.collapseJdk ?? true;
  const userFiles = new Set(trace.files.map((f) => f.path));
  const isUser = (fqn: string) => userFiles.size === 0 || userFiles.has(fileOfClass(fqn));

  const heap = new Map<string, HeapObject>();
  const stacks = new Map<number, readonly Frame[]>();
  const threadNames = new Map<number, string>();
  const open = new Map<number, Open[]>();
  const pending = new Map<number, Pending>();
  const lifelines = new Map<string, Lifeline>();
  const messages: SeqMessage[] = [];
  const activations: Activation[] = [];
  const senders = new Set<number>();
  let hiddenCalls = 0;
  let firstThread: number | null = null;

  const lifelineOf = (f: Frame): string | null => {
    const user = isUser(f.cls);
    if (!user && collapse) return null;
    const id = f.thisRef ?? `class:${f.cls}`;
    if (!lifelines.has(id)) {
      const runtime = f.thisRef ? (heap.get(f.thisRef)?.cls ?? f.cls) : f.cls;
      const l: Lifeline = {
        id,
        cls: shortClass(runtime),
        kind: f.thisRef ? 'object' : 'class',
        client: lifelines.size === 0,
        user,
      };
      if (f.thisRef) l.ref = f.thisRef;
      lifelines.set(id, l);
    }
    return id;
  };

  const valueText = (v: Value): string => {
    const p = primitiveText(v);
    if (p !== null) return p;
    if (v.k !== 'ref') return '?';
    const o = heap.get(v.id);
    if (!o) return v.id;
    if (o.kind === 'array' && o.elements && o.elements.length <= 4) {
      const prims = o.elements.map(primitiveText);
      if (prims.every((t) => t !== null)) return `[${prims.join(', ')}]`;
    }
    return o.kind === 'string' || o.kind === 'boxed'
      ? objectPreview(o)
      : `${objectPreview(o)} ${v.id}`;
  };

  const stackText = (frames: readonly Frame[]): string[] =>
    frames.map(
      (f) => `${shortClass(f.cls)}.${f.method} (${fileOfClass(f.cls).split('/').pop()}:${f.line})`,
    );

  const visibleBelow = (list: Open[], from: number): string | null => {
    for (let k = from; k >= 0; k--) {
      const l = list[k]!.lifeline;
      if (l !== null) return l;
    }
    return null;
  };

  const addMessage = (m: Omit<SeqMessage, 'row'>): SeqMessage => {
    const msg = { ...m, row: messages.length };
    messages.push(msg);
    senders.add(m.threadId);
    return msg;
  };

  const openActivation = (lifeline: string, threadId: number, row: number, list: Open[]) => {
    const level = list.filter((o) => o.lifeline === lifeline).length;
    const a: Activation = { lifeline, threadId, from: row, to: row, level };
    activations.push(a);
    return a;
  };

  const push = (s: Step, f: Frame, list: Open[], kind: 'call' | 'root' | 'start') => {
    const lifeline = lifelineOf(f);
    const caller = visibleBelow(list, list.length - 1);
    let callRow = messages.length;
    if (lifeline === null) {
      if (kind === 'call') hiddenCalls++;
    } else if (kind === 'call' && caller !== null) {
      const self = caller === lifeline;
      const create = f.method === '<init>' && !self;
      if (create) {
        const l = lifelines.get(lifeline)!;
        if (l.createdRow === undefined) l.createdRow = messages.length;
      }
      const { label, detail } = callLabel(f, self, valueText);
      callRow = addMessage({
        kind: create ? 'create' : 'call',
        from: caller,
        to: lifeline,
        self,
        step: s.i,
        threadId: s.threadId,
        file: s.file,
        line: s.line,
        label,
        detail,
      }).row;
    } else if (kind === 'start') {
      const name = threadNames.get(s.threadId) ?? `thread ${s.threadId}`;
      callRow = addMessage({
        kind: 'start',
        from: '',
        to: lifeline,
        self: false,
        step: s.i,
        threadId: s.threadId,
        file: s.file,
        line: s.line,
        label: `${name}: ${methodName(f)}()`,
        detail: `Thread "${name}" starts in ${shortClass(f.cls)}.${f.method}`,
      }).row;
    }
    const activation =
      lifeline === null ? null : openActivation(lifeline, s.threadId, callRow, list);
    list.push({ lifeline, callRow, activation, method: f.method });
  };

  /** Pop the top frame of a thread: a return arrow, a throws arrow, or nothing (root / hidden). */
  const pop = (s: Step, list: Open[], value: Value | undefined, thrown: Pending | undefined) => {
    const top = list.pop();
    if (!top) return;
    const caller = visibleBelow(list, list.length - 1);
    let endRow = messages.length - 1;
    if (top.lifeline !== null && caller !== null) {
      const self = caller === top.lifeline;
      if (thrown) {
        endRow = addMessage({
          kind: 'throw',
          from: top.lifeline,
          to: caller,
          self,
          step: s.i,
          threadId: s.threadId,
          file: s.file,
          line: s.line,
          label: `throws ${thrown.type}`,
          detail: `${top.method} ends with ${thrown.type}`,
          callRow: top.callRow,
          stack: thrown.stack,
        }).row;
      } else if (top.method !== '<init>' || value !== undefined) {
        const text = value === undefined ? '' : valueText(value);
        endRow = addMessage({
          kind: 'return',
          from: top.lifeline,
          to: caller,
          self,
          step: s.i,
          threadId: s.threadId,
          file: s.file,
          line: s.line,
          label: text,
          detail: value === undefined ? `${top.method} returns` : `${top.method} returns ${text}`,
          callRow: top.callRow,
        }).row;
      }
    }
    if (top.activation) top.activation.to = Math.max(top.activation.from, endRow);
  };

  /** Pop frames the stack no longer has (an exception unwound them, or a return was filtered). */
  const unwindTo = (s: Step, list: Open[], depth: number) => {
    while (list.length > depth) pop(s, list, undefined, pending.get(s.threadId));
  };

  for (const s of trace.steps) {
    if (s.snapshot === true) {
      heap.clear();
      stacks.clear();
      for (const st of s.stacks ?? []) stacks.set(st.threadId, st.frames);
    }
    for (const [id, obj] of Object.entries(s.heapChanges ?? {})) {
      if (obj === null) heap.delete(id);
      else heap.set(id, obj);
    }
    for (const t of s.threads ?? []) threadNames.set(t.id, t.name);
    if (s.frames) stacks.set(s.threadId, s.frames);

    const frames = stacks.get(s.threadId) ?? [];
    const depth = frames.length;
    const bottomUp = (k: number) => frames[depth - 1 - k]!;
    let list = open.get(s.threadId);
    if (!list) {
      list = [];
      open.set(s.threadId, list);
    }
    if (firstThread === null) firstThread = s.threadId;

    switch (s.event) {
      case 'call': {
        unwindTo(s, list, depth - 1);
        // Frames the trace never announced (e.g. the thread's first frames) come in as roots.
        while (list.length < depth - 1) push(s, bottomUp(list.length), list, 'root');
        pending.delete(s.threadId);
        if (depth > 0) push(s, frames[0]!, list, 'call');
        break;
      }
      case 'return': {
        unwindTo(s, list, depth);
        while (list.length < depth) push(s, bottomUp(list.length), list, 'root');
        pop(s, list, s.returnValue, pending.get(s.threadId));
        break;
      }
      case 'exception': {
        unwindTo(s, list, depth);
        while (list.length < depth) push(s, bottomUp(list.length), list, 'root');
        const type = (s.note ?? 'Exception').split(/[:—]/)[0]!.trim() || 'Exception';
        const stack = stackText(frames);
        const where = visibleBelow(list, list.length - 1);
        if (where !== null) {
          addMessage({
            kind: 'exception',
            from: where,
            to: where,
            self: true,
            step: s.i,
            threadId: s.threadId,
            file: s.file,
            line: s.line,
            label: type,
            detail: s.note ?? type,
            stack,
            caught: /caught in/.test(s.note ?? '') && !/not caught/.test(s.note ?? ''),
          });
        }
        pending.set(s.threadId, { type, stack });
        break;
      }
      case 'thread-start': {
        unwindTo(s, list, depth);
        const isFirst = s.threadId === firstThread;
        while (list.length < depth) {
          const k = list.length;
          push(s, bottomUp(k), list, !isFirst && k === depth - 1 ? 'start' : 'root');
        }
        break;
      }
      case 'thread-end': {
        while (list.length > 0) pop(s, list, undefined, pending.get(s.threadId));
        pending.delete(s.threadId);
        break;
      }
      default: {
        unwindTo(s, list, depth);
        while (list.length < depth) push(s, bottomUp(list.length), list, 'root');
        if (s.event === 'line') pending.delete(s.threadId);
      }
    }
  }
  // Close whatever is still running when the trace stops (timeout, step limit, uncaught).
  const last = messages.length - 1;
  for (const list of open.values()) {
    for (const o of list) if (o.activation) o.activation.to = Math.max(o.activation.from, last);
  }

  return {
    lifelines: [...lifelines.values()],
    messages,
    activations,
    threads: [...senders]
      .sort((a, b) => a - b)
      .map((id) => ({ id, name: threadNames.get(id) ?? `thread ${id}` })),
    hiddenCalls,
  };
}

function methodName(f: Frame): string {
  const m = /^lambda\$(.+)\$\d+$/.exec(f.method);
  return m ? `λ in ${m[1]}` : f.method;
}

function callLabel(
  f: Frame,
  self: boolean,
  valueText: (v: Value) => string,
): { label: string; detail: string } {
  const args = f.locals;
  const short = args.map((a) => valueText(a.value)).join(', ');
  const named = args.map((a) => `${a.name}=${valueText(a.value)}`).join(', ');
  let name: string;
  if (f.method === '<init>') name = self ? 'super' : `new ${shortClass(f.cls)}`;
  else if (f.method === '<clinit>') name = '«static init»';
  else name = methodName(f);
  const label = clip(f.method === '<clinit>' ? name : `${name}(${short})`);
  const detail = `${shortClass(f.cls)}.${f.method}(${named})`;
  return { label, detail };
}

function clip(s: string): string {
  return s.length <= MAX_LABEL ? s : `${s.slice(0, MAX_LABEL - 1)}…`;
}

/** Row of the last message at or before step `index` (-1 before the first message). */
export function messageAt(model: SequenceModel, index: number): number {
  const m = model.messages;
  let lo = 0;
  let hi = m.length - 1;
  let best = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (m[mid]!.step <= index) {
      best = mid;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  return best;
}

/** Text for an exception's stack (innermost first), as Java prints it. */
export function stackLines(m: SeqMessage): string[] {
  return (m.stack ?? []).map((l) => `at ${l}`);
}

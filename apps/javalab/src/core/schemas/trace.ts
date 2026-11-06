/**
 * Execution traces and test results (DATA-MODEL.md "Execution", TRACE-AND-RUNNER.md). One format
 * for runner traces and recorded `trace.json` files.
 *
 * Diff semantics (what the player in J08 relies on, and what the runner in J09 must emit):
 * - A **snapshot** step (`snapshot: true`) carries the complete state: `threads` (every thread),
 *   `stacks` (the stack of every thread that has one) and `heapChanges` (the whole heap).
 *   Step 0 is always a snapshot, and there is one at least every `TRACE_SNAPSHOT_INTERVAL` steps.
 * - Any other step is a **diff** against the previous step:
 *   - `frames`: the complete new stack of `threadId` (top frame first); absent = unchanged.
 *   - `heapChanges`: objects added or replaced (whole object), `null` = removed (collected).
 *   - `threads`: the complete new thread list; absent = unchanged.
 *   - `stacks` is not allowed.
 * - Objects that nothing reaches any more stay in the heap; the player greys them out
 *   ("collectable"). Only a `null` heap change removes an object.
 * - `stdoutAppend` across all steps concatenates to `stdout`.
 */
import { z } from 'zod';
import { fileOfClass, FqnSchema, SourceFilesSchema } from './source';

export const TRACE_SNAPSHOT_INTERVAL = 500;
/** Integrity checks stop reporting after this many problems (one bad id can break every step). */
const MAX_TRACE_ISSUES = 20;

export const PRIMITIVE_TYPES = [
  'boolean',
  'byte',
  'short',
  'int',
  'long',
  'float',
  'double',
  'char',
] as const;

/** A local, field, element or return value. `long` values beyond 2^53 are sent as strings. */
export const ValueSchema = z.discriminatedUnion('k', [
  z.object({
    k: z.literal('prim'),
    type: z.enum(PRIMITIVE_TYPES),
    v: z.union([z.string(), z.number(), z.boolean()]),
  }),
  z.object({ k: z.literal('ref'), id: z.string().min(1) }),
  z.object({ k: z.literal('null') }),
]);
export type Value = z.infer<typeof ValueSchema>;

export const LocalSchema = z.object({
  name: z.string().min(1),
  type: z.string().min(1),
  value: ValueSchema,
});

export const FrameSchema = z.object({
  method: z.string().min(1),
  cls: FqnSchema,
  line: z.number().int().min(1),
  locals: z.array(LocalSchema),
  /** Heap id of `this`; absent in static methods. */
  thisRef: z.string().min(1).optional(),
});
export type Frame = z.infer<typeof FrameSchema>;

export const HEAP_KINDS = ['object', 'array', 'string', 'boxed', 'lambda', 'class-static'] as const;

export const HeapObjectSchema = z
  .object({
    id: z.string().min(1),
    cls: z.string().min(1),
    kind: z.enum(HEAP_KINDS),
    fields: z.record(z.string(), ValueSchema).optional(),
    elements: z.array(ValueSchema).optional(),
    text: z.string().optional(),
    /** In the String pool (strings only). */
    interned: z.boolean().optional(),
    /** Renderer lookup key, e.g. 'java.util.HashMap' (renderer registry, J12). */
    renderHint: z.string().optional(),
  })
  .superRefine((o, ctx) => {
    if (o.kind === 'array' && o.elements === undefined) {
      ctx.addIssue({ code: 'custom', path: ['elements'], message: 'An array needs "elements"' });
    }
    if (o.kind === 'string' && o.text === undefined) {
      ctx.addIssue({ code: 'custom', path: ['text'], message: 'A string needs "text"' });
    }
    if (o.interned !== undefined && o.kind !== 'string') {
      ctx.addIssue({
        code: 'custom',
        path: ['interned'],
        message: 'Only strings can be interned',
      });
    }
  });
export type HeapObject = z.infer<typeof HeapObjectSchema>;

export const THREAD_STATES = [
  'NEW',
  'RUNNABLE',
  'BLOCKED',
  'WAITING',
  'TIMED_WAITING',
  'TERMINATED',
] as const;

export const ThreadStateSchema = z.object({
  id: z.number().int().min(0),
  name: z.string().min(1),
  state: z.enum(THREAD_STATES),
  /** Heap ids of monitors this thread holds. */
  holds: z.array(z.string().min(1)),
  /** Heap id of the monitor this thread is blocked on or waiting for. */
  waitingOn: z.string().min(1).optional(),
});
export type ThreadState = z.infer<typeof ThreadStateSchema>;

export const STEP_EVENTS = [
  'line',
  'call',
  'return',
  'exception',
  'thread-start',
  'thread-end',
  'lock-acquire',
  'lock-wait',
  'lock-release',
  'gc',
] as const;
export const StepEventSchema = z.enum(STEP_EVENTS);
export type StepEvent = z.infer<typeof StepEventSchema>;
const LOCK_EVENTS: readonly StepEvent[] = ['lock-acquire', 'lock-wait', 'lock-release'];

export const StepSchema = z
  .object({
    i: z.number().int().min(0),
    threadId: z.number().int().min(0),
    file: z.string().min(1),
    line: z.number().int().min(1),
    event: StepEventSchema,
    /** Full state follows; the player can start rebuilding here. */
    snapshot: z.boolean().optional(),
    /** Snapshot steps only: the stack of every thread (top frame first). */
    stacks: z
      .array(z.object({ threadId: z.number().int().min(0), frames: z.array(FrameSchema) }))
      .optional(),
    /** Diff steps: the new complete stack of `threadId` (top frame first). */
    frames: z.array(FrameSchema).optional(),
    heapChanges: z.record(z.string(), HeapObjectSchema.nullable()).optional(),
    threads: z.array(ThreadStateSchema).optional(),
    /** `return` steps: the value being returned (absent for void). */
    returnValue: ValueSchema.optional(),
    /** Lock events: heap id of the monitor. */
    lock: z.string().min(1).optional(),
    stdoutAppend: z.string().optional(),
    note: z.string().optional(),
  })
  .superRefine((s, ctx) => {
    const issue = (path: PropertyKey[], message: string) =>
      ctx.addIssue({ code: 'custom', path, message });
    if (s.snapshot === true) {
      if (s.stacks === undefined) issue(['stacks'], 'A snapshot step needs "stacks"');
      if (s.threads === undefined) issue(['threads'], 'A snapshot step needs "threads"');
      if (s.heapChanges === undefined)
        issue(['heapChanges'], 'A snapshot step needs "heapChanges"');
      if (s.frames !== undefined) {
        issue(['frames'], 'A snapshot step lists stacks in "stacks", not "frames"');
      }
    } else if (s.stacks !== undefined) {
      issue(['stacks'], '"stacks" is only allowed on snapshot steps');
    }
    if (s.returnValue !== undefined && s.event !== 'return') {
      issue(['returnValue'], '"returnValue" is only allowed on return steps');
    }
    if (LOCK_EVENTS.includes(s.event) && s.lock === undefined) {
      issue(['lock'], `A ${s.event} step needs "lock"`);
    }
    for (const [key, obj] of Object.entries(s.heapChanges ?? {})) {
      if (obj === null) {
        if (s.snapshot === true) issue(['heapChanges', key], 'A snapshot cannot remove objects');
      } else if (obj.id !== key) {
        issue(['heapChanges', key, 'id'], `Heap object id "${obj.id}" does not match its key`);
      }
    }
  });
export type Step = z.infer<typeof StepSchema>;

export const TRACE_SOURCES = ['runner', 'recorded'] as const;
export const TraceSourceSchema = z.enum(TRACE_SOURCES);
export const TRACE_OUTCOMES = [
  'ok',
  'exception',
  'timeout',
  'step-limit',
  'compile-error',
] as const;
export const TraceOutcomeSchema = z.enum(TRACE_OUTCOMES);
export type TraceOutcome = z.infer<typeof TraceOutcomeSchema>;

export const TraceErrorSchema = z.object({
  type: z.string().min(1),
  message: z.string(),
  file: z.string().optional(),
  line: z.number().int().min(1).optional(),
});

const TraceObjectSchema = z.object({
  version: z.literal(1),
  source: TraceSourceSchema,
  files: SourceFilesSchema,
  /** FQN of the class whose `main` ran, e.g. 'demo.Main'. */
  mainClass: FqnSchema,
  steps: z.array(StepSchema),
  stdout: z.string(),
  stderr: z.string(),
  outcome: TraceOutcomeSchema,
  error: TraceErrorSchema.optional(),
});

type TraceShape = z.infer<typeof TraceObjectSchema>;

/** Every heap id a value-carrying thing points at. */
function refsOfValue(v: Value | undefined, out: string[]): void {
  if (v?.k === 'ref') out.push(v.id);
}
function refsOfFrames(frames: readonly Frame[]): { path: PropertyKey[]; id: string }[] {
  const out: { path: PropertyKey[]; id: string }[] = [];
  frames.forEach((f, fi) => {
    if (f.thisRef !== undefined) out.push({ path: [fi, 'thisRef'], id: f.thisRef });
    f.locals.forEach((l, li) => {
      if (l.value.k === 'ref') out.push({ path: [fi, 'locals', li, 'value'], id: l.value.id });
    });
  });
  return out;
}
function refsOfObject(o: HeapObject): string[] {
  const out: string[] = [];
  for (const v of Object.values(o.fields ?? {})) refsOfValue(v, out);
  for (const v of o.elements ?? []) refsOfValue(v, out);
  return out;
}

/**
 * Replays the trace once (heap ids, stacks, threads) and reports structural problems a player
 * would trip over: wrong step numbers, missing snapshots, dangling references, unknown threads.
 */
function checkTrace(t: TraceShape, ctx: z.RefinementCtx): void {
  let count = 0;
  let suppressed = 0;
  const issue = (path: PropertyKey[], message: string) => {
    if (count >= MAX_TRACE_ISSUES) {
      suppressed++;
      return;
    }
    count++;
    ctx.addIssue({ code: 'custom', path, message });
  };

  const files = new Set(t.files.map((f) => f.path));
  if (t.files.length > 0 && !files.has(fileOfClass(t.mainClass))) {
    issue(['mainClass'], `Main class "${t.mainClass}" has no file "${fileOfClass(t.mainClass)}"`);
  }
  if ((t.outcome === 'exception' || t.outcome === 'compile-error') && t.error === undefined) {
    issue(['error'], `Outcome "${t.outcome}" needs an "error"`);
  }
  if (t.outcome === 'compile-error' && t.steps.length > 0) {
    issue(['steps'], 'A compile error trace has no steps');
  }

  const heap = new Map<string, HeapObject>();
  const stacks = new Map<number, Frame[]>();
  let threads = new Set<number>();
  let lastSnapshot = -1;
  let stdout = '';

  t.steps.forEach((s, i) => {
    const at = (...rest: PropertyKey[]) => ['steps', i, ...rest];
    if (s.i !== i) issue(at('i'), `Step number is ${s.i} but it is step ${i}`);
    if (files.size > 0 && !files.has(s.file)) {
      issue(at('file'), `File "${s.file}" is not in the trace's files`);
    }
    if (i === 0 && s.snapshot !== true) issue(at('snapshot'), 'Step 0 must be a snapshot');
    if (s.snapshot === true) lastSnapshot = i;
    else if (lastSnapshot >= 0 && i - lastSnapshot >= TRACE_SNAPSHOT_INTERVAL) {
      issue(
        at('snapshot'),
        `No snapshot for ${TRACE_SNAPSHOT_INTERVAL} steps (last at step ${lastSnapshot})`,
      );
      lastSnapshot = i; // report once per gap
    }

    // apply the step
    if (s.snapshot === true) {
      heap.clear();
      stacks.clear();
    }
    const removed: string[] = [];
    for (const [id, obj] of Object.entries(s.heapChanges ?? {})) {
      if (obj === null) {
        if (!heap.has(id))
          issue(at('heapChanges', id), `Removes "${id}", which is not on the heap`);
        heap.delete(id);
        removed.push(id);
      } else heap.set(id, obj);
    }
    if (s.threads) {
      threads = new Set();
      s.threads.forEach((th, ti) => {
        if (threads.has(th.id)) issue(at('threads', ti, 'id'), `Duplicate thread id ${th.id}`);
        threads.add(th.id);
      });
    }
    s.stacks?.forEach((st, si) => {
      if (!threads.has(st.threadId)) {
        issue(at('stacks', si, 'threadId'), `Stack for unknown thread ${st.threadId}`);
      }
      stacks.set(st.threadId, st.frames);
    });
    if (s.frames) stacks.set(s.threadId, s.frames);
    if (!threads.has(s.threadId)) issue(at('threadId'), `Unknown thread ${s.threadId}`);

    // references introduced by this step must exist after it
    const missing = (id: string) => !heap.has(id);
    const checkFrames = (frames: readonly Frame[], base: PropertyKey[]) => {
      for (const r of refsOfFrames(frames)) {
        if (missing(r.id))
          issue([...base, ...r.path], `Refers to "${r.id}", which is not on the heap`);
      }
    };
    s.stacks?.forEach((st, si) => checkFrames(st.frames, at('stacks', si, 'frames')));
    if (s.frames) checkFrames(s.frames, at('frames'));
    for (const [id, obj] of Object.entries(s.heapChanges ?? {})) {
      if (obj === null) continue;
      for (const ref of refsOfObject(obj)) {
        if (missing(ref))
          issue(at('heapChanges', id), `Refers to "${ref}", which is not on the heap`);
      }
    }
    s.threads?.forEach((th, ti) => {
      th.holds.forEach((h, hi) => {
        if (missing(h)) issue(at('threads', ti, 'holds', hi), `Lock "${h}" is not on the heap`);
      });
      if (th.waitingOn !== undefined && missing(th.waitingOn)) {
        issue(at('threads', ti, 'waitingOn'), `Lock "${th.waitingOn}" is not on the heap`);
      }
    });
    if (s.returnValue?.k === 'ref' && missing(s.returnValue.id)) {
      issue(at('returnValue'), `Refers to "${s.returnValue.id}", which is not on the heap`);
    }
    if (s.lock !== undefined && missing(s.lock))
      issue(at('lock'), `Lock "${s.lock}" is not on the heap`);

    // a removed object must not be referenced by anything left
    if (removed.length > 0) {
      const gone = new Set(removed);
      for (const [tid, frames] of stacks) {
        for (const r of refsOfFrames(frames)) {
          if (gone.has(r.id))
            issue(
              at('heapChanges', r.id),
              `Removes "${r.id}" but thread ${tid} still refers to it`,
            );
        }
      }
      for (const obj of heap.values()) {
        for (const ref of refsOfObject(obj)) {
          if (gone.has(ref))
            issue(at('heapChanges', ref), `Removes "${ref}" but "${obj.id}" still refers to it`);
        }
      }
    }
    stdout += s.stdoutAppend ?? '';
  });

  if (t.steps.length > 0 && stdout !== t.stdout) {
    issue(['stdout'], "Does not match the steps' stdoutAppend joined together");
  }
  if (suppressed > 0) {
    ctx.addIssue({ code: 'custom', path: ['steps'], message: `…and ${suppressed} more problems` });
  }
}

export const TraceSchema = TraceObjectSchema.superRefine(checkTrace);
export type Trace = z.infer<typeof TraceSchema>;

/**
 * What a board remembers about its last run. The trace itself is large and stored elsewhere:
 * `path` for a recorded trace.json, otherwise `id` in the trace store (runner-client, J10).
 */
export const TraceRefSchema = z.object({
  id: z.string().min(1),
  source: TraceSourceSchema,
  path: z.string().min(1).optional(),
  outcome: TraceOutcomeSchema,
  stepCount: z.number().int().min(0),
  createdAt: z.string(),
});
export type TraceRef = z.infer<typeof TraceRefSchema>;

export const TestResultSchema = z.object({
  name: z.string().min(1),
  status: z.enum(['pass', 'fail', 'error']),
  message: z.string().optional(),
  hidden: z.boolean(),
  durationMs: z.number().min(0),
});
export type TestResult = z.infer<typeof TestResultSchema>;

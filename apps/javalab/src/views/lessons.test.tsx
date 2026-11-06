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
import { ConsoleView, MemoryView, memoryModel } from './index';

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

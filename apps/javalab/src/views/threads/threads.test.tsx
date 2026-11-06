/**
 * J13 threads view. J-F7: the classic two-lock deadlock example shows a red cycle between two
 * threads. Fixture traces were recorded by the runner (fixtures/index.ts).
 */
import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { HeapObject, ThreadState, Trace } from '@/core';
import { prepareTrace, stateAt, type ExecState } from '@/trace';
import { memoryModel } from '../memory';
import { MemoryView } from '../memory';
import {
  deadlockAt,
  laneStateAt,
  loadThreadExample,
  lockLabel,
  threadsAt,
  threadsTimeline,
  ThreadsView,
  THREAD_EXAMPLES,
  waitForGraph,
  type ThreadExampleId,
} from './index';

const traces = {} as Record<ThreadExampleId, Trace>;
beforeAll(async () => {
  for (const ex of THREAD_EXAMPLES) traces[ex.id] = await loadThreadExample(ex.id);
});

const at = (t: Trace, i: number): ExecState => stateAt(prepareTrace(t), i);
const last = (t: Trace) => at(t, t.steps.length - 1);
const laneOf = (t: Trace, name: string) => threadsTimeline(t).lanes.find((l) => l.name === name)!;
/** Thread states of a lane in order, repeats merged. */
const statesOf = (t: Trace, name: string) =>
  laneOf(t, name).runs.reduce<string[]>(
    (acc, r) => (acc[acc.length - 1] === r.state ? acc : [...acc, r.state]),
    [],
  );

const th = (
  id: number,
  state: ThreadState['state'],
  holds: string[] = [],
  waitingOn?: string,
): ThreadState => ({
  id,
  name: `t${id}`,
  state,
  holds,
  ...(waitingOn ? { waitingOn } : {}),
});

describe('wait-for graph', () => {
  it('finds a cycle of BLOCKED threads, in order from the smallest id', () => {
    const g = waitForGraph([
      th(3, 'BLOCKED', ['@c'], '@a'),
      th(1, 'BLOCKED', ['@a'], '@b'),
      th(2, 'BLOCKED', ['@b'], '@c'),
      th(4, 'BLOCKED', [], '@a'),
    ]);
    expect(g.cycles).toEqual([[1, 2, 3]]);
    expect([...g.deadlocked].sort()).toEqual([1, 2, 3]);
    // t4 waits for t1, which is deadlocked: stuck, but not part of the cycle
    expect([...g.stuck]).toEqual([4]);
  });

  it('has no edge for wait() (waits for any notify) or a free monitor, and no cycle', () => {
    const g = waitForGraph([
      th(1, 'WAITING', [], '@a'),
      th(2, 'BLOCKED', [], '@free'),
      th(3, 'RUNNABLE', ['@a']),
    ]);
    expect(g.edges).toEqual([]);
    expect(g.cycles).toEqual([]);
  });

  it('treats waiting on a live Thread object as join(), so a join cycle is a deadlock', () => {
    const heap = new Map<string, HeapObject>([
      ['@t2', { id: '@t2', cls: 'java.lang.Thread', kind: 'object', text: 't2', fields: {} }],
    ]);
    const g = waitForGraph([th(1, 'WAITING', ['@m'], '@t2'), th(2, 'BLOCKED', [], '@m')], heap);
    expect(g.edges.map((e) => `${e.from}-${e.kind}->${e.to}`)).toEqual(['1-join->2', '2-lock->1']);
    expect(g.cycles).toEqual([[1, 2]]);
  });
});

describe('deadlock example (J-F7)', () => {
  it('records a two-thread cycle that lasts until the runner stops the program', () => {
    const t = traces.deadlock;
    expect(t.outcome).toBe('timeout');
    const tl = threadsTimeline(t);
    expect(tl.deadlocks).toHaveLength(1);
    const d = tl.deadlocks[0]!;
    expect(d.to).toBe(t.steps.length - 1);
    const names = d.threads.map((id) => tl.lanes.find((l) => l.id === id)!.name);
    expect(names).toEqual(['transfer-A-to-B', 'transfer-B-to-A']);
    const end = last(t);
    expect(d.locks.map((l) => lockLabel(end.heap, l))).toEqual([
      'Deadlock.accountB',
      'Deadlock.accountA',
    ]);
    // nobody is deadlocked one step earlier
    expect(deadlockAt(tl, d.from - 1)).toBeUndefined();
    // main is in join() on the first transfer thread: stuck, not in the cycle
    const now = threadsAt(end);
    const main = now.threads.find((r) => r.name === 'main')!;
    expect(main).toMatchObject({ state: 'WAITING', deadlocked: false, stuck: true });
    expect(lockLabel(end.heap, main.waitingOn!)).toBe('thread "transfer-A-to-B"');
    expect(now.graph.edges.find((e) => e.from === main.id)?.kind).toBe('join');
  });

  it('draws the cycle in red: banner, both lanes, red wait-for arrows, the threads table', () => {
    const t = traces.deadlock;
    const onSeek = vi.fn();
    render(<ThreadsView trace={t} exec={last(t)} onSeek={onSeek} />);
    const banner = screen.getByTestId('deadlock-banner');
    expect(banner).toHaveTextContent(
      'transfer-A-to-B waits for Deadlock.accountB, held by transfer-B-to-A; transfer-B-to-A waits for Deadlock.accountA, held by transfer-A-to-B',
    );
    expect(banner).toHaveTextContent('time limit');
    const tl = threadsTimeline(t);
    const [a, b] = tl.deadlocks[0]!.threads;
    const main = tl.lanes.find((l) => l.name === 'main')!.id;
    expect(
      screen.getByTestId(`lane-${a}`).querySelector(`[data-testid="deadlock-${a}"]`),
    ).not.toBeNull();
    expect(
      screen.getByTestId(`lane-${b}`).querySelector(`[data-testid="deadlock-${b}"]`),
    ).not.toBeNull();
    expect(screen.queryByTestId(`deadlock-${main}`)).toBeNull();
    const edges = within(screen.getByTestId('wait-for-graph')).getAllByTestId('wait-edge');
    expect(edges.map((e) => e.getAttribute('data-red'))).toEqual(['false', 'true', 'true']);
    expect(screen.getByTestId(`thread-row-${a}`)).toHaveTextContent('deadlocked');
    expect(screen.getByTestId(`thread-row-${main}`)).toHaveTextContent('stuck behind the deadlock');
    // who holds what
    const locks = screen.getByTestId('locks-table');
    expect(within(locks).getByText('Deadlock.accountA').closest('tr')).toHaveTextContent(
      'Deadlock.accountAtransfer-A-to-Btransfer-B-to-A—',
    );
    expect(onSeek).not.toHaveBeenCalled();
  });

  it('before the cycle forms, says where it will and offers to jump there', () => {
    const t = traces.deadlock;
    const onSeek = vi.fn();
    render(<ThreadsView trace={t} exec={at(t, 5)} onSeek={onSeek} />);
    expect(screen.queryByTestId('deadlock-banner')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Jump there' }));
    expect(onSeek).toHaveBeenCalledWith(threadsTimeline(t).deadlocks[0]!.from);
  });

  it('marks lock events on the lanes; clicking one seeks to its step', () => {
    const t = traces.deadlock;
    const onSeek = vi.fn();
    render(<ThreadsView trace={t} exec={at(t, 0)} onSeek={onSeek} />);
    const markers = screen.getAllByTestId('lock-marker');
    const waits = markers.filter((m) => m.getAttribute('data-kind') === 'wait');
    const named = waits.map((m) => m.getAttribute('aria-label')!);
    expect(named.some((n) => /transfer-A-to-B waits for Deadlock\.accountB$/.test(n))).toBe(true);
    expect(named.some((n) => /transfer-B-to-A waits for Deadlock\.accountA$/.test(n))).toBe(true);
    fireEvent.click(waits[0]!);
    expect(onSeek).toHaveBeenCalledWith(Number(waits[0]!.getAttribute('data-step')));
  });

  it('memory view: each thread column shows its locks; locked objects carry a badge', () => {
    const t = traces.deadlock;
    const end = last(t);
    const m = memoryModel(end);
    const a = m.threads.find((x) => x.name === 'transfer-A-to-B')!;
    expect(a).toMatchObject({
      state: 'BLOCKED',
      deadlocked: true,
      holds: [{ label: 'Deadlock.accountA' }],
      waitingOn: { label: 'Deadlock.accountB' },
    });
    expect(a.frames[0]?.method).toBe('transfer');
    const accountA = m.heap.find((o) => o.id === a.holds[0]!.id)!;
    expect(accountA.monitor).toEqual({
      owner: 'transfer-A-to-B',
      blocked: ['transfer-B-to-A'],
      waiting: [],
    });
    render(<MemoryView exec={end} />);
    expect(screen.getByTestId(`thread-locks-${a.id}`)).toHaveTextContent(
      'holds Deadlock.accountAblocked on Deadlock.accountB',
    );
    expect(screen.getByTestId(`thread-${a.id}`)).toHaveTextContent('deadlocked');
    expect(screen.getAllByTestId('monitor-badge').map((b) => b.textContent)).toContain(
      '🔒 locked by transfer-A-to-B · blocked: transfer-B-to-A',
    );
  });
});

describe('lock ordering (the fix)', () => {
  it('never deadlocks and both transfers finish', () => {
    const t = traces['lock-ordering'];
    expect(t.outcome).toBe('ok');
    expect(threadsTimeline(t).deadlocks).toEqual([]);
    for (const name of ['transfer-A-to-B', 'transfer-B-to-A']) {
      expect(statesOf(t, name).at(-1)).toBe('TERMINATED');
    }
  });
});

describe('race fixtures', () => {
  /** First step at which thread `name` is about to run line `line` of `file`. */
  const firstAt = (t: Trace, name: string, line: number) => {
    const id = laneOf(t, name).id;
    return t.steps.findIndex((s) => s.threadId === id && s.event === 'line' && s.line === line);
  };

  it('lost update: both workers read count before either writes it back', () => {
    const t = traces['lost-update'];
    expect(t.stdout).toBe('count = 2 (expected 4)\n');
    const read = 25; // int seen = count;
    const write = 27; // count = seen + 1;
    expect(t.files[0]!.content.split('\n')[read - 1]).toContain('int seen = count;');
    expect(t.files[0]!.content.split('\n')[write - 1]).toContain('count = seen + 1;');
    const readA = firstAt(t, 'worker-a', read);
    const readB = firstAt(t, 'worker-b', read);
    const writeA = firstAt(t, 'worker-a', write);
    const writeB = firstAt(t, 'worker-b', write);
    expect(Math.max(readA, readB)).toBeLessThan(Math.min(writeA, writeB));
    // the lanes show the two workers taking turns
    expect(laneOf(t, 'worker-a').ran.length).toBeGreaterThan(2);
    expect(laneOf(t, 'worker-b').ran.length).toBeGreaterThan(2);
    // and the shared counter ends at 2
    const statics = [...last(t).heap.values()].find((o) => o.kind === 'class-static')!;
    expect(statics.fields?.count).toMatchObject({ v: 2 });
  });

  it('check-then-act: both threads pass the check before either acts', () => {
    const t = traces['check-then-act'];
    expect(t.stdout.match(/booked A7/g)).toHaveLength(2);
    const lines = t.files[0]!.content.split('\n');
    const check = lines.findIndex((l) => l.includes('// check')) + 1;
    const act = lines.findIndex((l) => l.includes('// act')) + 1;
    const checks = ['alice', 'bob'].map((n) => firstAt(t, n, check));
    const acts = ['alice', 'bob'].map((n) => firstAt(t, n, act));
    expect(Math.max(...checks)).toBeLessThan(Math.min(...acts));
  });
});

describe('producer / consumer', () => {
  it('the consumer goes WAITING in wait(), BLOCKED when notified, then runs again', () => {
    const t = traces['producer-consumer'];
    const states = statesOf(t, 'consumer');
    const w = states.indexOf('WAITING');
    expect(w).toBeGreaterThanOrEqual(0);
    expect(states.slice(w)).toEqual(expect.arrayContaining(['BLOCKED', 'RUNNABLE']));
    expect(states.at(-1)).toBe('TERMINATED');
    expect(threadsTimeline(t).deadlocks).toEqual([]);
  });

  it('who holds what: while the consumer waits, the buffer lists it under waiting', () => {
    const t = traces['producer-consumer'];
    const consumer = laneOf(t, 'consumer');
    const run = consumer.runs.find((r) => r.state === 'WAITING')!;
    expect(laneStateAt(consumer, run.from)).toBe('WAITING');
    render(<ThreadsView trace={t} exec={at(t, run.from)} />);
    const row = within(screen.getByTestId('locks-table'))
      .getByText(/^ProducerConsumer\.Buffer @\d+$/)
      .closest('tr')!;
    expect(row).toHaveTextContent('consumer');
    // wait() releases the monitor: the consumer holds nothing while it waits
    expect(screen.getByTestId(`thread-row-${consumer.id}`)).toHaveTextContent('WAITING');
    const kinds = new Set(threadsTimeline(t).markers.map((m) => m.kind));
    expect([...kinds].sort()).toEqual(['acquire', 'release', 'wait']);
  });
});

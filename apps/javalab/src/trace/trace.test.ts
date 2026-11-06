import { describe, expect, it } from 'vitest';
import { fixtures, type HeapObject, type Step, type Trace } from '@/core';
import {
  continueTarget,
  breakpointKeys,
  prepareTrace,
  reverseContinueTarget,
  stateAt,
  stepOutTarget,
  stepOverTarget,
  TracePlayer,
  type ExecState,
  type PlayerTimer,
} from './index';

const trace = fixtures.counterTrace;
const p = prepareTrace(trace);
const M = 'demo/Main.java';

/** Comparable plain form of a state (heap in id order). */
function plain(s: ExecState) {
  return {
    index: s.index,
    heap: [...s.heap.entries()].sort(([a], [b]) => a.localeCompare(b)),
    stacks: [...s.stacks.entries()].sort(([a], [b]) => a - b),
    threads: s.threads,
    stdout: s.stdout,
    collectable: [...s.collectable].sort(),
  };
}

describe('state rebuild', () => {
  it('stepping forward one at a time equals a rebuild from the nearest snapshot, at every step', () => {
    let s = stateAt(p, 0);
    for (let i = 1; i < trace.steps.length; i++) {
      s = stateAt(p, i, s);
      expect(plain(s)).toEqual(plain(stateAt(p, i)));
    }
  });

  it('seeking backwards across a snapshot rebuilds the same state', () => {
    const forward = stateAt(p, 30, stateAt(p, 29));
    const back = stateAt(p, 30, stateAt(p, 35));
    expect(plain(back)).toEqual(plain(forward));
    expect(p.snapshots).toEqual([0, 31]);
  });

  it('clamps out-of-range seeks', () => {
    expect(stateAt(p, -5).index).toBe(0);
    expect(stateAt(p, 999).index).toBe(39);
  });

  it('tracks stacks, heap and stdout', () => {
    const s = stateAt(p, 3);
    const frames = s.stacks.get(1)!;
    expect(frames.map((f) => f.method)).toEqual(['<init>', 'main']);
    expect(s.heap.get('@2')?.fields?.name).toEqual({ k: 'ref', id: '@3' });
    expect(stateAt(p, 35).stdout).toBe('');
    expect(stateAt(p, 36).stdout).toBe('clicks=5\n');
    expect(stateAt(p, 39).stdout).toBe(trace.stdout);
  });

  it('greys the orphaned object once b = a, but keeps pool strings and statics reachable', () => {
    expect([...stateAt(p, 9).collectable]).toEqual([]);
    // step 10: a and b both refer to @2; the "temp" counter @4 is unreachable.
    expect([...stateAt(p, 10).collectable]).toEqual(['@4']);
    // its name "temp" (@5) is an interned literal: the String pool keeps it alive.
    expect(stateAt(p, 10).collectable.has('@5')).toBe(false);
    // at the end main's frame is gone: only pool strings and statics remain reachable.
    expect([...stateAt(p, 39).collectable].sort()).toEqual(['@1', '@2', '@4', '@6', '@8']);
  });

  it('a value being returned is reachable while it is in flight', () => {
    const s = stateAt(p, 33);
    expect(s.step.returnValue).toEqual({ k: 'ref', id: '@3' });
    expect(s.collectable.has('@3')).toBe(false);
  });
});

describe('stepping targets', () => {
  it('step over runs a call; step out leaves the method', () => {
    expect(trace.steps[11]).toMatchObject({ file: M, line: 9 });
    expect(stepOverTarget(p, 11)).toBe(14); // over a.increment()
    expect(stepOutTarget(p, 12)).toBe(14); // out of increment
    expect(stepOverTarget(p, 5)).toBe(9); // over new Counter("temp")
    expect(stepOutTarget(p, 38)).toBe(39); // main returns: thread ends
    expect(stepOverTarget(p, 39)).toBe(39); // the end stays at the end
  });

  it('continue stops where a breakpoint line is first reached', () => {
    const bps = breakpointKeys([{ file: M, line: 9 }]);
    expect(continueTarget(p, 0, bps)).toBe(11);
    expect(continueTarget(p, 11, bps)).toBe(15);
    expect(continueTarget(p, 27, bps)).toBe(39); // none left: the end
    expect(reverseContinueTarget(p, 15, bps)).toBe(11);
    expect(reverseContinueTarget(p, 11, bps)).toBe(0);
    // a breakpoint on a constructor's first line stops on the call step
    expect(continueTarget(p, 0, breakpointKeys([{ file: 'demo/Counter.java', line: 10 }]))).toBe(2);
  });
});

describe('TracePlayer', () => {
  function fakeTimer() {
    let fn: (() => void) | null = null;
    const timer: PlayerTimer = {
      setInterval: (f) => {
        fn = f;
        return 1;
      },
      clearInterval: () => {
        fn = null;
      },
    };
    return {
      timer,
      tick: (n = 1) => {
        for (let k = 0; k < n && fn; k++) fn();
      },
      running: () => fn !== null,
    };
  }

  it('steps, notifies subscribers and keeps snapshots stable between changes', () => {
    const player = new TracePlayer(trace);
    let calls = 0;
    player.subscribe(() => calls++);
    const first = player.getSnapshot();
    expect(player.getSnapshot()).toBe(first);
    player.stepInto();
    expect(player.getSnapshot().index).toBe(1);
    player.stepBack();
    player.stepBack(); // already at 0: no change
    expect(player.getSnapshot().index).toBe(0);
    expect(calls).toBe(2);
    expect(player.runToCall('getCount')).toBe(true);
    expect(player.getSnapshot().index).toBe(34);
    expect(player.runToCall('getCount')).toBe(false);
  });

  it('plays at the chosen speed and stops at a breakpoint, then at the end', () => {
    const t = fakeTimer();
    const player = new TracePlayer(trace, { timer: t.timer });
    player.setBreakpoints([{ file: M, line: 12 }]);
    player.play();
    expect(player.getSnapshot().playing).toBe(true);
    t.tick(100);
    expect(player.getSnapshot()).toMatchObject({
      index: 36,
      playing: false,
      stoppedAt: 'breakpoint',
    });
    player.play();
    t.tick(100);
    expect(player.getSnapshot()).toMatchObject({ index: 39, playing: false, stoppedAt: 'end' });
    expect(t.running()).toBe(false);
    player.play(); // from the end: starts over
    expect(player.getSnapshot().index).toBe(0);
    player.pause();
    player.setSpeed(25);
    expect(player.getSnapshot().speed).toBe(25);
  });

  it('continue reports a breakpoint stop', () => {
    const player = new TracePlayer(trace);
    player.setBreakpoints([{ file: M, line: 9 }]);
    player.continue();
    expect(player.getSnapshot()).toMatchObject({ index: 11, stoppedAt: 'breakpoint' });
    player.stepInto();
    expect(player.getSnapshot().stoppedAt).toBeUndefined();
  });
});

describe('performance (50,000 steps)', () => {
  /** One counter object updated every step; a snapshot every 500 steps. */
  function bigTrace(n: number): Trace {
    const obj = (v: number): HeapObject => ({
      id: '@1',
      cls: 'demo.Big',
      kind: 'object',
      fields: { v: { k: 'prim', type: 'int', v } },
    });
    const frame = (line: number) => ({
      method: 'main',
      cls: 'demo.Main',
      line,
      locals: [{ name: 'b', type: 'Big', value: { k: 'ref' as const, id: '@1' } }],
    });
    const threads = [{ id: 1, name: 'main', state: 'RUNNABLE' as const, holds: [] }];
    const steps: Step[] = [];
    for (let i = 0; i < n; i++) {
      const line = 3 + (i % 5);
      steps.push(
        i % 500 === 0
          ? {
              i,
              threadId: 1,
              file: 'demo/Main.java',
              line,
              event: 'line',
              snapshot: true,
              threads,
              stacks: [{ threadId: 1, frames: [frame(line)] }],
              heapChanges: { '@1': obj(i) },
            }
          : {
              i,
              threadId: 1,
              file: 'demo/Main.java',
              line,
              event: 'line',
              frames: [frame(line)],
              heapChanges: { '@1': obj(i) },
            },
      );
    }
    return {
      version: 1,
      source: 'recorded',
      files: [],
      mainClass: 'demo.Main',
      steps,
      stdout: '',
      stderr: '',
      outcome: 'ok',
    };
  }

  it('prepares once and seeks anywhere quickly', () => {
    const big = bigTrace(50_000);
    const t0 = performance.now();
    const bp = prepareTrace(big);
    let s = stateAt(bp, 0);
    for (let k = 0; k < 500; k++) s = stateAt(bp, (k * 7919) % 50_000, s);
    for (let k = 0; k < 2000; k++) s = stateAt(bp, 20_000 + k, s); // playing forward
    const ms = performance.now() - t0;
    expect(s.heap.get('@1')?.fields?.v).toEqual({ k: 'prim', type: 'int', v: 21_999 });
    expect(ms).toBeLessThan(1500);
  });
});

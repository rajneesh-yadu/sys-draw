/**
 * J21 performance fixtures (spec non-functional requirements):
 * - "Parsing and diagram update within 300 ms of typing for 2,000 lines of code";
 * - "The trace player handles 50,000 steps smoothly".
 * Fixtures come from src/test/perf-fixtures.ts (built in code). Budgets are for this test
 * environment (jsdom, other test files sharing the CPU), so they are best-of-N and leave room;
 * the numbers before and after the J21 pass are in docs/PROGRESS.md.
 */
import 'fake-indexeddb/auto';
import { act, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDexieAdapter, createProgressStore, memoryProgressStorage } from '@repo/platform';
import { STORAGE_SCOPE, TraceSchema } from '@/core';
import { buildView, layoutAll } from '@/diagram';
import { ModelSession, parseProject } from '@/model';
import { registry } from '@/registry';
import { reviewModel } from '@/rules';
import type { RunnerClient, RunnerMonitor, RunnerStatus } from '@/runner-client';
import { prepareTrace, stateAt } from '@/trace';
import { lineCount, perfProject, perfTrace } from './testing/perf-fixtures';
import { mount } from './mount';
import { createModeServices } from './workspace';

/** Best of `runs` timings of `f`, in ms. */
async function best(runs: number, f: () => unknown): Promise<number> {
  let ms = Infinity;
  for (let r = 0; r < runs; r++) {
    const t0 = performance.now();
    await f();
    ms = Math.min(ms, performance.now() - t0);
  }
  return ms;
}

const report = (what: string, ms: number) => console.info(`[perf] ${what}: ${ms.toFixed(0)} ms`);

describe('2,000-line project', () => {
  const files = perfProject();

  it('is at least 2,000 lines in 20 files', () => {
    expect(lineCount(files)).toBeGreaterThanOrEqual(2000);
    expect(files).toHaveLength(20);
  });

  it('parses cold in under 300 ms', async () => {
    parseProject([{ path: 'W.java', content: 'class W { void f() { int a = 1; } }' }]); // warm the JIT
    let model = parseProject([]);
    const ms = await best(3, () => (model = parseProject(files)));
    report(`cold parse of ${lineCount(files)} lines`, ms);
    expect(model.types).toHaveLength(20);
    expect(model.diagnostics).toEqual([]);
    expect(ms).toBeLessThan(300);
  });

  it('re-parses after typing in one file in under 100 ms (unchanged files are reused)', async () => {
    const session = new ModelSession();
    session.update(files);
    let k = 0;
    const ms = await best(5, () => {
      k++;
      session.update(
        files.map((f, i) =>
          i === 7 ? { ...f, content: f.content.replace('int x = a + 0;', `int x = a + ${k};`) } : f,
        ),
      );
    });
    report('re-parse after a one-file edit', ms);
    expect(ms).toBeLessThan(100);
  });

  it('reviews and lays out the diagram quickly', async () => {
    const model = parseProject(files);
    const review = await best(3, () => reviewModel(model, registry.rules()));
    report('design review', review);
    expect(review).toBeLessThan(100);
    const view = buildView(model);
    expect(view.boxes).toHaveLength(20);
    const layout = await best(2, () => layoutAll(view.boxes, view.lines, {}));
    report('elk layout of 20 classes', layout);
    expect(layout).toBeLessThan(1500);
  });
});

describe('50,000-step trace', () => {
  const trace = perfTrace();

  it('is a valid 50,000-step trace with two threads, locks, collections and collected objects', () => {
    expect(trace.steps).toHaveLength(50_000);
    const t0 = performance.now();
    const r = TraceSchema.safeParse(trace);
    const ms = performance.now() - t0;
    report('validating 50,000 steps', ms);
    expect(r.success, r.success ? '' : r.error.message.slice(0, 400)).toBe(true);
    expect(ms).toBeLessThan(4000);
    const events = new Set(trace.steps.map((s) => s.event));
    for (const e of ['call', 'return', 'lock-acquire', 'lock-release', 'gc', 'thread-start']) {
      expect(events.has(e as never), e).toBe(true);
    }
  });

  it('prepares once and seeks anywhere quickly', async () => {
    const ms = await best(2, () => {
      const p = prepareTrace(trace);
      let s = stateAt(p, 0);
      for (let k = 0; k < 500; k++) s = stateAt(p, (k * 7919) % 50_000, s);
    });
    report('prepare + 500 random seeks', ms);
    expect(ms).toBeLessThan(1500);
  });
});

// ---------------------------------------------------------------- through the shell

const online: RunnerStatus = {
  state: 'online',
  health: { name: 'r', version: '0.1.0', jdk: '21', ready: true, javaVersions: [17, 21] },
};
const monitor: RunnerMonitor = {
  getStatus: () => online,
  subscribe: () => () => {},
  start() {},
  stop() {},
  check: async () => online,
  reportOffline() {},
};

const mounted: (() => void)[] = [];
afterEach(() => {
  for (const stop of mounted.splice(0)) stop();
  window.history.replaceState(null, '', '/');
  localStorage.clear();
});

describe('the shell with a 50,000-step trace', () => {
  it('opens it, and every view steps and seeks without stalling', async () => {
    const big = perfTrace();
    const client: RunnerClient = {
      baseUrl: 'fake',
      health: vi.fn(),
      compile: vi.fn(async () => ({
        ok: true,
        diagnostics: [],
        classes: ['shop.Main'],
        mainClasses: ['shop.Main'],
      })),
      trace: vi.fn(async () => big),
      test: vi.fn(),
      bytecode: vi.fn(),
    };
    window.history.replaceState(null, '', '/javalab');
    const el = document.createElement('div');
    document.body.append(el);
    let unmount!: () => void;
    await act(async () => {
      unmount = await mount(el, {
        adapter: createDexieAdapter('perf-shell', { scope: STORAGE_SCOPE }),
        delayMs: 5,
        runner: { client, monitor },
        modes: createModeServices({
          progress: createProgressStore(memoryProgressStorage()),
          otherApps: () => [],
        }),
      });
    });
    mounted.push(() => {
      act(() => unmount());
      el.remove();
    });
    await screen.findByRole('textbox', { name: /^Source of / });

    let t0 = performance.now();
    await act(async () =>
      fireEvent.click(within(screen.getByTestId('run-bar')).getByRole('button', { name: 'Trace' })),
    );
    await screen.findByTestId('player-position');
    const open = performance.now() - t0;
    report('trace opens in the shell', open);
    expect(open).toBeLessThan(2000);

    const tabs = within(screen.getByRole('tablist', { name: 'Views' }));
    const slider = () => screen.getByRole('slider', { name: 'Timeline' });
    const position = () => screen.getByTestId('player-position').textContent;
    for (const tab of ['Memory', 'Sequence', 'Collections', 'Threads', 'Console']) {
      t0 = performance.now();
      act(() => fireEvent.click(tabs.getByRole('tab', { name: tab })));
      const first = performance.now() - t0;
      act(() => fireEvent.change(slider(), { target: { value: '30000' } }));
      t0 = performance.now();
      for (let k = 0; k < 20; k++) act(() => fireEvent.keyDown(document.body, { key: 'F7' }));
      const perStep = (performance.now() - t0) / 20;
      expect(position()).toContain('Step 30020 /');
      t0 = performance.now();
      for (let k = 0; k < 10; k++) {
        act(() => fireEvent.change(slider(), { target: { value: String(1000 + k * 4900) } }));
      }
      const perSeek = (performance.now() - t0) / 10;
      report(
        `${tab}: first render ${first.toFixed(0)} ms, step ${perStep.toFixed(1)} ms, far seek`,
        perSeek,
      );
      expect(first, `${tab} first render`).toBeLessThan(1500);
      // ~60 steps a second in jsdom, which is much slower than a browser
      expect(perStep, `${tab} per step`).toBeLessThan(60);
      expect(perSeek, `${tab} per far seek`).toBeLessThan(250);
    }
  }, 60_000);
});

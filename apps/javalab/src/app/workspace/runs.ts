/**
 * Runs (J10): Run / Trace / Test of a board on the local runner. One run per board at a time, in
 * memory: its phase for the run bar, the compiler messages (editor markers) with the exact file
 * contents they belong to, and the latest test results. `runBoard` does the work:
 *
 *   check runner → /compile (markers; stop on errors) → /trace or /test → open the trace in the
 *   board's player / store the results → remember the run on the board (lastTrace, lastTests).
 *
 * Cancel aborts the HTTP request. The runner itself keeps going until its own limit (no cancel
 * endpoint yet), but the UI is free at once and ignores the late answer.
 */
import { createContext, useContext, useState } from 'react';
import { useStore } from 'zustand';
import { createStore, type StoreApi } from 'zustand/vanilla';
import type { Diagnostic, SourceFile, Trace, TraceRef } from '@/core';
import {
  diagnosticSummary,
  isRunnerError,
  RUNNER_START_COMMAND,
  splitTestFiles,
  toEditorDiagnostics,
  type RunnerClient,
  type RunnerDiagnostic,
  type RunnerMonitor,
  type RunnerTestResult,
} from '@/runner-client';
import { renderHints } from '@/views';
import type { DrawerTab } from '../prefs';
import type { WorkspaceStore } from './store';
import type { TraceSessionsStore } from './trace-sessions';

export type RunKind = 'run' | 'trace' | 'test';
export type RunPhase =
  | 'checking'
  | 'compiling'
  | 'running'
  | 'done'
  | 'compile-error'
  | 'failed'
  | 'offline'
  | 'cancelled';

export const BUSY_PHASES: readonly RunPhase[] = ['checking', 'compiling', 'running'];

export interface CompileOutput {
  /** The files exactly as compiled: markers show only while a file still has this content. */
  files: SourceFile[];
  diagnostics: Diagnostic[];
  /** Messages with no file/line. */
  global: string[];
}

export interface BoardRun {
  kind: RunKind;
  phase: RunPhase;
  startedAt: number;
  endedAt?: number;
  /** One line for the run bar ("Traced 120 steps", "2 errors", the offline guidance…). */
  message?: string;
  compile?: CompileOutput;
  /** Main class used (or to choose from) — from the last compile. */
  mainClasses?: string[];
  mainClass?: string;
  /** Latest test results with their test methods (the board saves them without). */
  tests?: RunnerTestResult[];
  /** Test the trace was taken from (trace-this-test). */
  tracedTest?: string;
}

export interface RunsState {
  runs: Readonly<Record<string, BoardRun>>;
  /** Main class picked in the run bar, per board. */
  mainChoice: Readonly<Record<string, string>>;
  /** Start a run (cancels the board's current one); returns the signal for its requests. */
  begin(boardId: string, kind: RunKind, now: number, extra?: Partial<BoardRun>): AbortSignal;
  /** Update the board's run if it is still the run `signal` belongs to. */
  update(boardId: string, signal: AbortSignal, patch: Partial<BoardRun>): void;
  cancel(boardId: string, now: number): void;
  chooseMain(boardId: string, mainClass: string): void;
}
export type RunsStore = StoreApi<RunsState>;

export function createRunsStore(): RunsStore {
  const controllers = new Map<string, AbortController>();
  return createStore<RunsState>()((set, get) => ({
    runs: {},
    mainChoice: {},
    begin(boardId, kind, now, extra) {
      controllers.get(boardId)?.abort();
      const c = new AbortController();
      controllers.set(boardId, c);
      const prev = get().runs[boardId];
      const run: BoardRun = {
        kind,
        phase: 'checking',
        startedAt: now,
        // Keep the last compile output and tests until this run replaces them.
        ...(prev?.compile ? { compile: prev.compile } : {}),
        ...(prev?.tests ? { tests: prev.tests } : {}),
        ...(prev?.mainClasses ? { mainClasses: prev.mainClasses } : {}),
        ...extra,
      };
      set({ runs: { ...get().runs, [boardId]: run } });
      return c.signal;
    },
    update(boardId, signal, patch) {
      if (controllers.get(boardId)?.signal !== signal || signal.aborted) return;
      const run = get().runs[boardId];
      if (!run) return;
      set({ runs: { ...get().runs, [boardId]: { ...run, ...patch } } });
    },
    cancel(boardId, now) {
      const c = controllers.get(boardId);
      const run = get().runs[boardId];
      if (!c || !run || !BUSY_PHASES.includes(run.phase)) return;
      c.abort();
      controllers.delete(boardId);
      set({
        runs: {
          ...get().runs,
          [boardId]: {
            ...run,
            phase: 'cancelled',
            endedAt: now,
            message:
              'Cancelled. (The runner finishes the program in the background, up to its time limit.)',
          },
        },
      });
    },
    chooseMain(boardId, mainClass) {
      set({ mainChoice: { ...get().mainChoice, [boardId]: mainClass } });
    },
  }));
}

export const isBusy = (run: BoardRun | undefined) =>
  run !== undefined && BUSY_PHASES.includes(run.phase);

/** Compiler markers that still apply: only for files unchanged since they were compiled. */
export function compileDiagnosticsFor(
  run: BoardRun | undefined,
  files: readonly SourceFile[],
): Diagnostic[] {
  const out = run?.compile;
  if (!out || out.diagnostics.length === 0) return [];
  const now = new Map(files.map((f) => [f.path, f.content]));
  const compiled = new Map(out.files.map((f) => [f.path, f.content]));
  return out.diagnostics.filter((d) => {
    const c = compiled.get(d.file);
    return c !== undefined && now.get(d.file) === c;
  });
}

/** Editor diagnostics: the parser's, plus compiler messages on lines the parser doesn't flag. */
export function mergeDiagnostics(
  parser: readonly Diagnostic[],
  compiler: readonly Diagnostic[],
): readonly Diagnostic[] {
  if (compiler.length === 0) return parser;
  const flagged = new Set(
    parser.filter((d) => d.severity === 'error').map((d) => `${d.file}:${d.range.startLine}`),
  );
  return [...parser, ...compiler.filter((d) => !flagged.has(`${d.file}:${d.range.startLine}`))];
}

// ---------------------------------------------------------------- React access

export interface RunnerServices {
  client: RunnerClient;
  monitor: RunnerMonitor;
  runs: RunsStore;
}
export const RunnerContext = createContext<RunnerServices | null>(null);

export function useRunnerServices(): RunnerServices {
  const ctx = useContext(RunnerContext);
  if (!ctx) throw new Error('RunnerContext is missing (the shell provides it)');
  return ctx;
}

/** The runs store; panes rendered on their own (tests) get a private, empty one. */
export function useRunsStore(): RunsStore {
  const ctx = useContext(RunnerContext);
  const [own] = useState(createRunsStore);
  return ctx?.runs ?? own;
}

export function useBoardRun(boardId: string): BoardRun | undefined {
  return useStore(useRunsStore(), (s) => s.runs[boardId]);
}

// ---------------------------------------------------------------- runBoard

export interface RunContext {
  client: RunnerClient;
  monitor?: Pick<RunnerMonitor, 'check' | 'reportOffline'>;
  workspace: WorkspaceStore;
  sessions: TraceSessionsStore;
  runs: RunsStore;
  now?: () => number;
  newId?: () => string;
}

export interface RunOptions {
  /** `pkg.LotTest#method`: trace this one test (kind 'trace'). */
  traceTest?: string;
}

export interface RunResult {
  phase: RunPhase;
  /** The drawer tab that shows the result. */
  tab?: DrawerTab;
}

export const offlineMessage = () =>
  `The Java runner isn't running. Start it from the repo folder with \`${RUNNER_START_COMMAND}\` ` +
  '(needs JDK 21 and Maven). Lessons and recorded traces still work without it.';

const newRunId = () =>
  globalThis.crypto?.randomUUID?.() ?? `run-${Date.now()}-${Math.random().toString(36).slice(2)}`;

function compiled(files: readonly SourceFile[], diags: readonly RunnerDiagnostic[]): CompileOutput {
  const { diagnostics, global } = toEditorDiagnostics(diags);
  return { files: [...files], diagnostics, global };
}

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;

function traceSummary(kind: RunKind, trace: Trace, ms: number): string {
  const secs = `${(ms / 1000).toFixed(1)} s`;
  const steps = plural(trace.steps.length, 'step');
  switch (trace.outcome) {
    case 'ok':
      return kind === 'run' ? `Finished in ${secs} (${steps})` : `Traced ${steps} in ${secs}`;
    case 'exception':
      return `Ended with ${trace.error?.type ?? 'an exception'}${trace.error?.line ? ` at line ${trace.error.line}` : ''} (${steps})`;
    case 'timeout':
      return `Stopped at the time limit after ${steps}`;
    case 'step-limit':
      return trace.error?.type === 'OutputLimit'
        ? `Stopped: too much output (${steps})`
        : `Stopped at the step limit (${steps})`;
    case 'compile-error':
      return 'Did not compile';
  }
}

export async function runBoard(
  ctx: RunContext,
  boardId: string,
  kind: RunKind,
  options: RunOptions = {},
): Promise<RunResult> {
  const now = ctx.now ?? (() => Date.now());
  const board = ctx.workspace.getState().data.boards[boardId];
  if (!board) return { phase: 'failed' };
  const files = board.files;
  const javaVersion = board.javaVersion;
  const { code, tests } = splitTestFiles(files);
  const runs = ctx.runs.getState();
  const signal = runs.begin(
    boardId,
    kind,
    now(),
    options.traceTest ? { tracedTest: options.traceTest } : {},
  );
  const update = (patch: Partial<BoardRun>) => ctx.runs.getState().update(boardId, signal, patch);
  const end = (phase: RunPhase, message: string, patch: Partial<BoardRun> = {}): RunResult => {
    update({ phase, message, endedAt: now(), ...patch });
    return { phase };
  };

  if (kind === 'test' && tests.length === 0) {
    return end(
      'failed',
      'No tests on this board: add a JUnit 5 test class in a file ending in Test.java.',
    );
  }
  if (kind !== 'test' && !options.traceTest && code.length === 0) {
    return end('failed', 'No Java files to run.');
  }

  try {
    if (ctx.monitor) {
      const status = await ctx.monitor.check();
      if (signal.aborted) return { phase: 'cancelled' };
      if (status.state !== 'online') return end('offline', offlineMessage());
    }

    if (kind === 'test' || options.traceTest) {
      update({
        phase: 'running',
        message: options.traceTest ? 'Tracing the test…' : 'Running tests…',
      });
      const started = now();
      const res = await ctx.client.test(
        {
          files: code,
          tests: { visible: tests, hidden: [] },
          javaVersion,
          ...(options.traceTest
            ? { traceTest: options.traceTest, renderHints: renderHints() }
            : {}),
        },
        signal,
      );
      if (signal.aborted) return { phase: 'cancelled' };
      const out = compiled(files, res.diagnostics);
      if (res.outcome === 'compile-error') {
        const summary = diagnosticSummary(out.diagnostics) || 'compile errors';
        return end('compile-error', `Tests did not compile: ${summary}`, { compile: out });
      }
      const results = res.results;
      ctx.workspace.getState().recordRun(boardId, {
        lastTests: results.map(({ name, status, message, hidden, durationMs }) => ({
          name,
          status,
          hidden,
          durationMs,
          ...(message !== undefined ? { message } : {}),
        })),
      });
      if (options.traceTest) {
        if (!res.trace)
          return end('failed', 'The runner sent no trace for this test.', {
            compile: out,
            tests: results,
          });
        openTrace(ctx, boardId, res.trace, now);
        return {
          ...end(
            'done',
            `Traced ${options.traceTest.split('#').pop() ?? 'test'}: ${plural(res.trace.steps.length, 'step')}`,
            {
              compile: out,
              tests: results,
            },
          ),
          tab: 'memory',
        };
      }
      const passed = results.filter((r) => r.status === 'pass').length;
      const ms = now() - started;
      const timedOut = res.outcome === 'timeout' ? ' — stopped at the time limit' : '';
      return {
        ...end(
          'done',
          `${passed}/${plural(results.length, 'test')} passed in ${(ms / 1000).toFixed(1)} s${timedOut}`,
          {
            compile: out,
            tests: results,
          },
        ),
        tab: 'tests',
      };
    }

    // Run / Trace: compile first (fast, gives markers and the main classes).
    update({ phase: 'compiling', message: 'Compiling…' });
    const comp = await ctx.client.compile({ files: code, javaVersion }, signal);
    if (signal.aborted) return { phase: 'cancelled' };
    const out = compiled(code, comp.diagnostics);
    if (!comp.ok) {
      const summary = diagnosticSummary(out.diagnostics) || out.global[0] || 'compile errors';
      return end('compile-error', `Did not compile: ${summary}`, {
        compile: out,
        mainClasses: comp.mainClasses,
      });
    }
    const mains = [...comp.mainClasses].sort();
    if (mains.length === 0) {
      return end(
        'failed',
        'Nothing to run: add `public static void main(String[] args)` to a class.',
        { compile: out, mainClasses: [] },
      );
    }
    const choice = ctx.runs.getState().mainChoice[boardId];
    const mainClass = choice && mains.includes(choice) ? choice : mains[0]!;
    update({
      phase: 'running',
      message: kind === 'run' ? `Running ${mainClass}…` : `Tracing ${mainClass}…`,
      compile: out,
      mainClasses: mains,
      mainClass,
    });
    const started = now();
    // render hints: the runner sends collection internals the J12 renderers draw
    const trace = await ctx.client.trace(
      { files: code, mainClass, javaVersion, renderHints: renderHints() },
      signal,
    );
    if (signal.aborted) return { phase: 'cancelled' };
    openTrace(ctx, boardId, trace, now);
    return {
      ...end(
        trace.outcome === 'compile-error' ? 'compile-error' : 'done',
        traceSummary(kind, trace, now() - started),
      ),
      tab: kind === 'run' ? 'console' : 'memory',
    };
  } catch (e) {
    if (signal.aborted || isRunnerError(e, 'aborted')) return { phase: 'cancelled' };
    if (isRunnerError(e, 'offline')) {
      ctx.monitor?.reportOffline(e.message);
      return end('offline', offlineMessage());
    }
    return end('failed', e instanceof Error ? e.message : String(e));
  }

  function openTrace(c: RunContext, id: string, trace: Trace, clock: () => number) {
    c.sessions.getState().open(id, trace);
    const ref: TraceRef = {
      id: (c.newId ?? newRunId)(),
      source: trace.source,
      outcome: trace.outcome,
      stepCount: trace.steps.length,
      createdAt: new Date(clock()).toISOString(),
    };
    c.workspace.getState().recordRun(id, { lastTrace: ref });
  }
}

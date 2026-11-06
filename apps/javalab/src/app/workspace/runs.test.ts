import { describe, expect, it, vi } from 'vitest';
import { decodeWorkspace, fixtures, type Trace, type WorkspaceDeps } from '@/core';
import {
  RunnerError,
  type CompileResponse,
  type RunnerClient,
  type TestRunResponse,
} from '@/runner-client';
import {
  activeBoard,
  compileDiagnosticsFor,
  createRunsStore,
  createTraceSessionsStore,
  createWorkspaceStore,
  mergeDiagnostics,
  runBoard,
  type RunContext,
} from './index';

const TRACE = fixtures.counterTrace as Trace;
const OK_COMPILE: CompileResponse = {
  ok: true,
  diagnostics: [],
  classes: ['Main'],
  mainClasses: ['Main'],
};

function setup(client: Partial<RunnerClient>, online = true) {
  let n = 0;
  const deps: WorkspaceDeps = {
    newId: (k) => `${k}_${++n}`,
    now: () => '2026-11-06T00:00:00.000Z',
  };
  const d = decodeWorkspace(null, deps);
  const workspace = createWorkspaceStore({ data: d.data, activeBoardId: d.activeBoardId }, deps);
  const monitor = {
    check: vi.fn(async () =>
      online ? { state: 'online' as const } : { state: 'offline' as const },
    ),
    reportOffline: vi.fn(),
  };
  const ctx: RunContext = {
    client: {
      baseUrl: 'x',
      health: vi.fn(),
      compile: vi.fn(async () => OK_COMPILE),
      trace: vi.fn(async () => TRACE),
      test: vi.fn(),
      bytecode: vi.fn(),
      ...client,
    } as RunnerClient,
    monitor,
    workspace,
    sessions: createTraceSessionsStore(),
    runs: createRunsStore(),
    now: () => 1000,
    newId: () => 'trace-1',
  };
  const id = d.activeBoardId;
  const board = () => activeBoard(workspace.getState());
  const run = () => ctx.runs.getState().runs[id];
  return { ctx, id, board, run, monitor, workspace };
}

describe('runBoard', () => {
  it('Run: compiles, traces main, opens the trace and remembers it on the board', async () => {
    const { ctx, id, board, run } = setup({});
    const r = await runBoard(ctx, id, 'run');
    expect(r).toEqual({ phase: 'done', tab: 'console' });
    expect(ctx.client.trace).toHaveBeenCalledWith(
      {
        files: board().files,
        mainClass: 'Main',
        javaVersion: 21,
        // collection internals for the J12 renderers
        renderHints: expect.arrayContaining(['java.util.HashMap', 'java.util.ArrayList']),
      },
      expect.any(AbortSignal),
    );
    expect(ctx.sessions.getState().players[id]?.trace).toBe(TRACE);
    expect(board().lastTrace).toEqual({
      id: 'trace-1',
      source: TRACE.source,
      outcome: 'ok',
      stepCount: TRACE.steps.length,
      createdAt: new Date(1000).toISOString(),
    });
    expect(run()).toMatchObject({ phase: 'done', mainClass: 'Main' });
    expect(run()?.message).toMatch(/^Finished in/);
  });

  it('Trace opens the Memory tab', async () => {
    const { ctx, id } = setup({});
    expect(await runBoard(ctx, id, 'trace')).toEqual({ phase: 'done', tab: 'memory' });
  });

  it('compile errors become markers (while the file is unchanged) and nothing runs', async () => {
    const compile = vi.fn(async (): Promise<CompileResponse> => ({
      ok: false,
      diagnostics: [
        {
          file: 'Main.java',
          line: 2,
          column: 5,
          endLine: 2,
          endColumn: 9,
          severity: 'error',
          message: 'cannot find symbol',
        },
      ],
      classes: [],
      mainClasses: [],
    }));
    const { ctx, id, board, run, workspace } = setup({ compile });
    expect(await runBoard(ctx, id, 'run')).toEqual({ phase: 'compile-error' });
    expect(ctx.client.trace).not.toHaveBeenCalled();
    expect(run()?.message).toBe('Did not compile: 1 error');
    const markers = compileDiagnosticsFor(run(), board().files);
    expect(markers).toEqual([
      {
        file: 'Main.java',
        range: { startLine: 2, startColumn: 5, endLine: 2, endColumn: 8 },
        severity: 'error',
        message: 'cannot find symbol',
        source: 'compiler',
      },
    ]);
    workspace.getState().setFileContent(id, 'Main.java', '// edited\n');
    expect(compileDiagnosticsFor(run(), board().files)).toEqual([]);
  });

  it('offline: says how to start the runner, without calling it', async () => {
    const { ctx, id, run } = setup({}, false);
    expect(await runBoard(ctx, id, 'run')).toEqual({ phase: 'offline' });
    expect(ctx.client.compile).not.toHaveBeenCalled();
    expect(run()?.message).toMatch(/pnpm runner/);
  });

  it('a runner that disappears mid-run is reported offline', async () => {
    const trace = vi.fn(async () => {
      throw new RunnerError('offline', 'gone');
    });
    const { ctx, id, run, monitor } = setup({ trace });
    expect(await runBoard(ctx, id, 'trace')).toEqual({ phase: 'offline' });
    expect(monitor.reportOffline).toHaveBeenCalledWith('gone');
    expect(run()?.phase).toBe('offline');
  });

  it('Cancel frees the board at once and ignores the late answer', async () => {
    let finish!: (t: Trace) => void;
    const trace = vi.fn(
      (_req: unknown, signal?: AbortSignal) =>
        new Promise<Trace>((resolve, reject) => {
          finish = resolve;
          signal?.addEventListener('abort', () => reject(new RunnerError('aborted', 'Cancelled')));
        }),
    );
    const { ctx, id, run, board } = setup({ trace });
    const p = runBoard(ctx, id, 'trace');
    await vi.waitFor(() => expect(run()?.phase).toBe('running'));
    ctx.runs.getState().cancel(id, 2000);
    finish(TRACE);
    expect(await p).toEqual({ phase: 'cancelled' });
    expect(run()?.phase).toBe('cancelled');
    expect(ctx.sessions.getState().players[id]).toBeUndefined();
    expect(board().lastTrace).toBeUndefined();
  });

  it('uses the chosen main class when there are several', async () => {
    const compile = vi.fn(async () => ({ ...OK_COMPILE, mainClasses: ['b.Main', 'a.Main'] }));
    const { ctx, id, run } = setup({ compile });
    await runBoard(ctx, id, 'run');
    expect(run()).toMatchObject({ mainClasses: ['a.Main', 'b.Main'], mainClass: 'a.Main' });
    ctx.runs.getState().chooseMain(id, 'b.Main');
    await runBoard(ctx, id, 'run');
    expect(ctx.client.trace).toHaveBeenLastCalledWith(
      expect.objectContaining({ mainClass: 'b.Main' }),
      expect.any(AbortSignal),
    );
  });

  it('says so when there is no main method', async () => {
    const compile = vi.fn(async () => ({ ...OK_COMPILE, mainClasses: [] }));
    const { ctx, id, run } = setup({ compile });
    expect(await runBoard(ctx, id, 'run')).toEqual({ phase: 'failed' });
    expect(run()?.message).toMatch(/static void main/);
  });

  it('Test: runs JUnit files as tests, the rest as code, and saves the results', async () => {
    const res: TestRunResponse = {
      outcome: 'ok',
      diagnostics: [],
      results: [
        {
          name: 'CalcTest.adds()',
          status: 'pass',
          hidden: false,
          durationMs: 2,
          className: 'CalcTest',
          methodName: 'adds',
        },
        {
          name: 'CalcTest.subs()',
          status: 'fail',
          message: 'expected 1',
          hidden: false,
          durationMs: 1,
          className: 'CalcTest',
          methodName: 'subs',
        },
      ],
      stdout: '',
      stderr: '',
    };
    const test = vi.fn(async () => res);
    const { ctx, id, run, board, workspace } = setup({ test });
    expect((await runBoard(ctx, id, 'test')).phase).toBe('failed'); // no tests yet
    workspace
      .getState()
      .addFile(id, 'CalcTest.java', 'import org.junit.jupiter.api.Test;\nclass CalcTest {}\n');
    expect(await runBoard(ctx, id, 'test')).toEqual({ phase: 'done', tab: 'tests' });
    const call = test.mock.calls[0] as unknown as [
      { files: { path: string }[]; tests: { visible: { path: string }[] } },
    ];
    expect(call[0].files.map((f) => f.path)).toEqual(['Main.java']);
    expect(call[0].tests.visible.map((f) => f.path)).toEqual(['CalcTest.java']);
    expect(run()?.message).toMatch(/^1\/2 tests passed/);
    expect(board().lastTests).toEqual([
      { name: 'CalcTest.adds()', status: 'pass', hidden: false, durationMs: 2 },
      {
        name: 'CalcTest.subs()',
        status: 'fail',
        message: 'expected 1',
        hidden: false,
        durationMs: 1,
      },
    ]);

    // Trace one failing test.
    test.mockResolvedValueOnce({ ...res, trace: TRACE });
    expect(await runBoard(ctx, id, 'trace', { traceTest: 'CalcTest#subs' })).toEqual({
      phase: 'done',
      tab: 'memory',
    });
    expect(test).toHaveBeenLastCalledWith(
      expect.objectContaining({ traceTest: 'CalcTest#subs' }),
      expect.any(AbortSignal),
    );
    expect(ctx.sessions.getState().players[id]?.trace).toBe(TRACE);
  });
});

describe('mergeDiagnostics', () => {
  it('adds compiler messages except on lines the parser already flags', () => {
    const d = (line: number, source: 'parser' | 'compiler') => ({
      file: 'A.java',
      range: { startLine: line, startColumn: 1, endLine: line, endColumn: 1 },
      severity: 'error' as const,
      message: source,
      source,
    });
    const parser = [d(1, 'parser')];
    expect(mergeDiagnostics(parser, [])).toBe(parser);
    expect(mergeDiagnostics(parser, [d(1, 'compiler'), d(2, 'compiler')])).toEqual([
      d(1, 'parser'),
      d(2, 'compiler'),
    ]);
  });
});

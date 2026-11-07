/**
 * Practice test runs (J20): a Debug item's or a Refactor exercise's own tests, from the registry
 * (Refactor's goal tests are sent as hidden tests), against the board's code. Results go to the
 * board's run (Tests tab) and into `practice.lastRun`, which the mode controllers judge.
 */
import { boardTarget, practiceTestRequest } from '@/modes';
import { registry as defaultRegistry, type JavaLabRegistry } from '@/registry';
import { diagnosticSummary, isRunnerError, toEditorDiagnostics } from '@/runner-client';
import { offlineMessage, type RunContext, type RunResult } from './runs';

export async function runPracticeTests(
  ctx: RunContext,
  boardId: string,
  registry: JavaLabRegistry = defaultRegistry,
): Promise<RunResult> {
  const now = ctx.now ?? (() => Date.now());
  const board = ctx.workspace.getState().data.boards[boardId];
  const target = board ? boardTarget(registry, board) : undefined;
  const request = board && target && practiceTestRequest(target, board.files, board.javaVersion);
  if (!board || !request) return { phase: 'failed' };
  const signal = ctx.runs.getState().begin(boardId, 'test', now());
  const update = (patch: Parameters<ReturnType<typeof ctx.runs.getState>['update']>[2]) =>
    ctx.runs.getState().update(boardId, signal, patch);
  const end = (phase: RunResult['phase'], message: string, patch = {}): RunResult => {
    update({ phase, message, endedAt: now(), ...patch });
    return { phase };
  };
  try {
    if (ctx.monitor) {
      const status = await ctx.monitor.check();
      if (signal.aborted) return { phase: 'cancelled' };
      if (status.state !== 'online') return end('offline', offlineMessage());
    }
    update({ phase: 'running', message: 'Running the tests…' });
    const started = now();
    const res = await ctx.client.test(request, signal);
    if (signal.aborted) return { phase: 'cancelled' };
    const { diagnostics, global } = toEditorDiagnostics(res.diagnostics);
    const compile = { files: [...board.files], diagnostics, global };
    const results = res.results.map(({ name, status, message, hidden, durationMs }) => ({
      name,
      status,
      hidden,
      durationMs,
      ...(message !== undefined ? { message } : {}),
    }));
    ctx.workspace.getState().updatePractice(boardId, (p) => ({
      ...p,
      lastRun: {
        at: new Date(now()).toISOString(),
        outcome: res.outcome,
        results,
        files: board.files.map((f) => ({ ...f })),
      },
    }));
    if (res.outcome === 'compile-error') {
      const summary = diagnosticSummary(diagnostics) || global[0] || 'compile errors';
      return end('compile-error', `The tests did not compile: ${summary}`, { compile });
    }
    ctx.workspace.getState().recordRun(boardId, { lastTests: results });
    const passed = results.filter((r) => r.status === 'pass').length;
    const secs = ((now() - started) / 1000).toFixed(1);
    const timedOut = res.outcome === 'timeout' ? ' — stopped at the time limit' : '';
    return {
      ...end('done', `${passed}/${results.length} tests passed in ${secs} s${timedOut}`, {
        compile,
        tests: res.results,
      }),
      tab: 'tests',
    };
  } catch (e) {
    if (signal.aborted || isRunnerError(e, 'aborted')) return { phase: 'cancelled' };
    if (isRunnerError(e, 'offline')) {
      ctx.monitor?.reportOffline(e.message);
      return end('offline', offlineMessage());
    }
    return end('failed', e instanceof Error ? e.message : String(e));
  }
}

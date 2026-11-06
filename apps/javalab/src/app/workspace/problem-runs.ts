/**
 * Problem test runs (J15): every test of an LLD problem that applies now — visible, hidden,
 * concurrency, and the started follow-ups' tests — in one `/test` call, using the problem's own
 * copies of the tests. Results go to the board's run (Tests tab, hidden ones flagged) and into
 * the problem progress (`lastRun`), which the step checks and the rubric read.
 */
import type { CodeBoard, LldProblem } from '@/core';
import {
  notCompiledResults,
  problemTestRequest,
  uncompiledFollowUps,
  type TestGroupId,
} from '@/problems';
import { registry } from '@/registry';
import { diagnosticSummary, isRunnerError, toEditorDiagnostics } from '@/runner-client';
import { offlineMessage, type RunContext, type RunResult } from './runs';

export async function runProblemTests(
  ctx: RunContext,
  boardId: string,
  problem: LldProblem,
): Promise<RunResult> {
  const now = ctx.now ?? (() => Date.now());
  const board = ctx.workspace.getState().data.boards[boardId];
  if (!board?.problem) return { phase: 'failed' };
  const progress = board.problem;
  const request = (skip: TestGroupId[] = []) =>
    problemTestRequest(problem, progress, board.files, board.javaVersion, skip);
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
    update({ phase: 'running', message: 'Running the problem tests (visible and hidden)…' });
    const started = now();
    let res = await ctx.client.test(request(), signal);
    if (signal.aborted) return { phase: 'cancelled' };
    const { diagnostics, global } = toEditorDiagnostics(res.diagnostics);
    const compile = { files: [...board.files], diagnostics, global };
    // Follow-up tests that need classes not written yet: run the rest, report those as errors.
    const errorFiles = [
      ...new Set(diagnostics.filter((d) => d.severity === 'error').map((d) => d.file)),
    ];
    const skipped =
      res.outcome === 'compile-error' ? uncompiledFollowUps(problem, progress, errorFiles) : [];
    const notCompiled = skipped.flatMap((g) => {
      const first = diagnostics.find((d) => d.severity === 'error')!;
      return notCompiledResults(
        problem,
        progress,
        g,
        `Does not compile yet: ${first.message} (${first.file}:${first.range.startLine})`,
      );
    });
    if (skipped.length > 0) {
      res = await ctx.client.test(request(skipped), signal);
      if (signal.aborted) return { phase: 'cancelled' };
    }
    const results = [
      ...res.results.map(({ name, status, message, hidden, durationMs }) => ({
        name,
        status,
        hidden,
        durationMs,
        ...(message !== undefined ? { message } : {}),
      })),
      ...notCompiled,
    ];
    ctx.workspace.getState().updateProblem(boardId, (p) => ({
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
      return end('compile-error', `Problem tests did not compile: ${summary}`, { compile });
    }
    ctx.workspace.getState().recordRun(boardId, { lastTests: results });
    const passed = results.filter((r) => r.status === 'pass').length;
    const hidden = results.filter((r) => r.hidden).length;
    const secs = ((now() - started) / 1000).toFixed(1);
    const timedOut = res.outcome === 'timeout' ? ' — stopped at the time limit' : '';
    return {
      ...end(
        'done',
        `${passed}/${results.length} problem tests passed (${hidden} hidden) in ${secs} s${timedOut}`,
        {
          compile,
          tests: [
            ...res.results,
            ...notCompiled.map((r) => ({
              ...r,
              className: r.name.replace(/\..*$/, ''),
              methodName: '',
            })),
          ],
        },
      ),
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

/** The registry problem a board was started from (J15), if it still exists. */
export const problemOf = (board: CodeBoard): LldProblem | undefined =>
  board.problem ? registry.lldProblems().find((p) => p.id === board.problem!.problemId) : undefined;

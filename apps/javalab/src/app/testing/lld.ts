/**
 * Test support for LLD problems (J15): play a problem the way a user would — start the board,
 * answer, list actors and use cases, write a reference solution's code into it, run the problem
 * tests, start each follow-up and write the reference's changes for it — through the real store
 * and `runProblemTests`, against any runner client (a fake that passes every test, or the real
 * runner in problems.runner.test.ts).
 */
import { vi } from 'vitest';
import {
  decodeWorkspace,
  type LldProblem,
  type ReferenceSolution,
  type SourceFile,
  type WorkspaceDeps,
} from '@/core';
import { parseProject } from '@/model';
import { checkSteps, referenceStages, scoreRubric, type ProblemInputs } from '@/problems';
import { reviewModel } from '@/rules';
import type { RunnerClient, RunnerTestResult, TestRequest } from '@/runner-client';
import {
  activeBoard,
  createRunsStore,
  createTraceSessionsStore,
  createWorkspaceStore,
  runProblemTests,
  type RunContext,
  type WorkspaceStore,
} from '../workspace';

export function problemWorkspace(): WorkspaceStore {
  let n = 0;
  const deps: WorkspaceDeps = {
    newId: (k) => `${k}_${++n}`,
    now: () => '2026-11-06T00:00:00.000Z',
  };
  const d = decodeWorkspace(null, deps);
  return createWorkspaceStore({ data: d.data, activeBoardId: d.activeBoardId }, deps);
}

/** `@Test void name()` methods of a JUnit file. */
export const testMethods = (f: SourceFile) =>
  [...f.content.matchAll(/@Test\s+void\s+(\w+)\s*\(/g)].map((m) => m[1]!);

/** A runner whose `/test` passes every test it is sent (and records the requests). */
export function passingClient(): RunnerClient & { requests: TestRequest[] } {
  const requests: TestRequest[] = [];
  const results = (files: readonly SourceFile[], hidden: boolean): RunnerTestResult[] =>
    files.flatMap((f) => {
      const cls = f.path.replace(/^.*\//, '').replace(/\.java$/, '');
      const pkg = f.path.includes('/')
        ? `${f.path.slice(0, f.path.lastIndexOf('/')).replace(/\//g, '.')}.`
        : '';
      return testMethods(f).map((m) => ({
        name: `${cls}.${m}()`,
        status: 'pass' as const,
        hidden,
        durationMs: 1,
        className: `${pkg}${cls}`,
        methodName: m,
      }));
    });
  return {
    baseUrl: 'fake',
    requests,
    health: vi.fn(),
    compile: vi.fn(),
    trace: vi.fn(),
    bytecode: vi.fn(),
    test: vi.fn(async (req: TestRequest) => {
      requests.push(req);
      return {
        outcome: 'ok' as const,
        diagnostics: [],
        results: [...results(req.tests.visible, false), ...results(req.tests.hidden, true)],
        stdout: '',
        stderr: '',
      };
    }),
  };
}

export function runContext(workspace: WorkspaceStore, client: RunnerClient): RunContext {
  return {
    client,
    workspace,
    sessions: createTraceSessionsStore(),
    runs: createRunsStore(),
  };
}

/** Make the board's files match `files` (edit existing, add new), like a user typing it in. */
export function writeCode(
  workspace: WorkspaceStore,
  boardId: string,
  files: readonly SourceFile[],
) {
  for (const f of files) {
    const board = workspace.getState().data.boards[boardId]!;
    const r = board.files.some((b) => b.path === f.path)
      ? workspace.getState().setFileContent(boardId, f.path, f.content)
      : workspace.getState().addFile(boardId, f.path, f.content);
    if (!r.ok) throw new Error(r.reason);
  }
}

/** What the guide shows for a board: inputs, step statuses and the rubric. */
export function evaluateBoard(workspace: WorkspaceStore, boardId: string, problem: LldProblem) {
  const board = workspace.getState().data.boards[boardId]!;
  const model = parseProject(board.files);
  const review = reviewModel(model);
  const inputs: ProblemInputs = {
    problem,
    progress: board.problem!,
    files: board.files,
    snapshots: board.snapshots,
    model,
    findings: review.findings,
    patterns: review.patterns,
  };
  return { inputs, review, steps: checkSteps(inputs), score: scoreRubric(inputs) };
}

export interface SolveLog {
  boardId: string;
  /** Score and failing tests after each stage ('base', then each follow-up id). */
  stages: { id: string; total: number; failed: string[]; phase: string; message?: string }[];
}

/** Play `problem` from its start screen to the last follow-up with `solution`'s code. */
export async function solveWith(
  problem: LldProblem,
  solution: ReferenceSolution,
  client: RunnerClient,
  workspace: WorkspaceStore = problemWorkspace(),
): Promise<SolveLog> {
  const s = () => workspace.getState();
  const ok = (r: { ok: boolean; reason?: string }) => {
    if (!r.ok) throw new Error(r.reason);
  };
  ok(
    s().startProblem(
      problem,
      problem.clarifyingQuestions.map((q) => q.defaultAnswer),
      true,
    ),
  );
  const boardId = activeBoard(s()).id;
  ok(
    s().updateProblem(boardId, (p) => ({
      ...p,
      actors: problem.actors?.slice(0, 2) ?? ['Driver'],
      useCases: problem.useCases?.slice(0, 3) ?? ['a', 'b', 'c'],
    })),
  );
  const ctx = runContext(workspace, client);
  const log: SolveLog = { boardId, stages: [] };
  const stages = referenceStages(problem, solution);
  for (const stage of stages) {
    if (stage.id !== 'base') {
      ok(
        s().startFollowUp(
          boardId,
          problem.followUps.find((f) => f.id === stage.id)!,
        ),
      );
    }
    writeCode(workspace, boardId, stage.files);
    const r = await runProblemTests(ctx, boardId, problem);
    const run = ctx.runs.getState().runs[boardId];
    const lastRun = s().data.boards[boardId]!.problem!.lastRun;
    log.stages.push({
      id: stage.id,
      total: evaluateBoard(workspace, boardId, problem).score.total,
      failed: (lastRun?.results ?? [])
        .filter((t) => t.status !== 'pass')
        .map((t) => `${t.name}: ${t.message ?? t.status}`),
      phase: r.phase,
      ...(run?.message ? { message: run.message } : {}),
    });
  }
  return log;
}

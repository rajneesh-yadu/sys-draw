/**
 * J-F11 against a real runner (skipped unless JAVALAB_RUNNER_URL is set):
 *   JAVALAB_RUNNER_URL=http://127.0.0.1:7071 pnpm --filter @repo/javalab test problems.runner
 * The parking-lot starter compiles and fails the hidden tests; each reference solution, typed into
 * a problem board stage by stage, passes every visible, hidden, concurrency and follow-up test
 * and scores 100/100. J19: the same for every other LLD problem in the registry (the starter fails
 * every hidden test; every reference passes everything at every stage and ends at 100/100).
 */
import { describe, expect, it } from 'vitest';
import { registry } from '@/registry';
import { createRunnerClient } from '@/runner-client';
import { evaluateBoard, problemWorkspace, runContext, solveWith } from './testing/lld';
import { activeBoard, runProblemTests } from './workspace';

const others = registry.lldProblems().filter((p) => p.id !== 'lld.parking-lot');
const parkingLot = registry.lldProblems().find((p) => p.id === 'lld.parking-lot')!;

const URL = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env
  .JAVALAB_RUNNER_URL;

describe.runIf(URL)('parking lot on a real runner (J15)', () => {
  it('the starter compiles and fails every hidden test', async () => {
    const ws = problemWorkspace();
    ws.getState().startProblem(
      parkingLot,
      parkingLot.clarifyingQuestions.map((q) => q.defaultAnswer),
      true,
    );
    const id = ws.getState().activeBoardId;
    const r = await runProblemTests(
      runContext(ws, createRunnerClient({ baseUrl: URL! })),
      id,
      parkingLot,
    );
    expect(r.phase).toBe('done');
    const results = activeBoard(ws.getState()).problem!.lastRun!.results;
    expect(results.filter((t) => t.hidden)).toHaveLength(16);
    expect(results.filter((t) => t.status === 'pass')).toEqual([]);
    expect(evaluateBoard(ws, id, parkingLot).score.total).toBe(20);
  }, 60_000);

  for (const solution of parkingLot.referenceSolutions) {
    it(`"${solution.name}": every test passes at every stage, 100/100`, async () => {
      const log = await solveWith(parkingLot, solution, createRunnerClient({ baseUrl: URL! }));
      expect(log.stages.map((s) => ({ id: s.id, failed: s.failed, phase: s.phase }))).toEqual(
        ['base', 'new-vehicle', 'monthly-pass', 'ev-charging'].map((id) => ({
          id,
          failed: [],
          phase: 'done',
        })),
      );
      expect(log.stages.map((s) => s.total)).toEqual([85, 100, 100, 100]);
    }, 120_000);
  }
});

describe.runIf(URL)('the other LLD problems on a real runner (J19)', () => {
  for (const problem of others) {
    it(`${problem.id}: the starter compiles and fails every hidden test`, async () => {
      const ws = problemWorkspace();
      ws.getState().startProblem(
        problem,
        problem.clarifyingQuestions.map((q) => q.defaultAnswer),
        true,
      );
      const id = ws.getState().activeBoardId;
      const r = await runProblemTests(
        runContext(ws, createRunnerClient({ baseUrl: URL! })),
        id,
        problem,
      );
      expect(r.phase).toBe('done');
      const results = activeBoard(ws.getState()).problem!.lastRun!.results;
      expect(results.filter((t) => t.hidden).length).toBeGreaterThan(0);
      expect(results.filter((t) => t.hidden && t.status === 'pass').map((t) => t.name)).toEqual([]);
    }, 60_000);

    for (const solution of problem.referenceSolutions) {
      it(`${problem.id} "${solution.name}": every test passes at every stage, ends at 100/100`, async () => {
        const log = await solveWith(problem, solution, createRunnerClient({ baseUrl: URL! }));
        expect(log.stages.map((s) => ({ id: s.id, failed: s.failed, phase: s.phase }))).toEqual(
          ['base', ...problem.followUps.map((f) => f.id)].map((id) => ({
            id,
            failed: [],
            phase: 'done',
          })),
        );
        expect(log.stages.at(-1)!.total).toBe(100);
      }, 180_000);
    }
  }
});

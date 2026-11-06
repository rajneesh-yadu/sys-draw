/**
 * J15 store actions and problem runs, with a fake runner: starting a problem board, clarifying
 * before/after coding, follow-up snapshots, the problem test request (hidden tests never on the
 * board), follow-up tests that don't compile yet, and both reference solutions scoring 100%
 * through the real parser, review and rubric. problems.runner.test.ts repeats the last part
 * against a real runner.
 */
import { describe, expect, it, vi } from 'vitest';
import { registry } from '@/registry';
import type { RunnerClient, TestRunResponse } from '@/runner-client';
import {
  evaluateBoard,
  passingClient,
  problemWorkspace,
  runContext,
  solveWith,
  writeCode,
} from '../testing/lld';
import { activeBoard, runProblemTests } from './index';

const parkingLot = registry.lldProblems().find((p) => p.id === 'lld.parking-lot')!;
const defaults = parkingLot.clarifyingQuestions.map((q) => q.defaultAnswer);

describe('LLD problem boards (J15)', () => {
  it('startProblem: starter + visible tests, Guided LLD, answers confirmed before coding', () => {
    const ws = problemWorkspace();
    expect(ws.getState().startProblem(parkingLot, defaults, true).ok).toBe(true);
    const board = activeBoard(ws.getState());
    expect(board.name).toBe('Design a parking lot');
    expect(board.mode).toBe('guided-lld');
    expect(board.problemId).toBe('lld.parking-lot');
    expect(board.files.map((f) => f.path)).toEqual([
      ...parkingLot.starter.map((f) => f.path),
      'parking/ParkingLotTest.java',
    ]);
    // hidden and concurrency tests never reach the board
    expect(board.files.some((f) => /Hidden|Concurrency/.test(f.path))).toBe(false);
    expect(board.problem).toMatchObject({
      problemId: 'lld.parking-lot',
      clarified: 'before-coding',
      answers: defaults,
      currentStep: 'clarify',
      followUps: [],
    });
  });

  it('skipping the questions, then answering after changing the code, is "after-coding"', () => {
    const ws = problemWorkspace();
    ws.getState().startProblem(parkingLot, defaults, false);
    const id = ws.getState().activeBoardId;
    expect(activeBoard(ws.getState()).problem!.clarified).toBeUndefined();
    ws.getState().addFile(id, 'parking/Floor.java');
    ws.getState().confirmAnswers(id, parkingLot, defaults);
    expect(activeBoard(ws.getState()).problem!.clarified).toBe('after-coding');
    // a first 'before-coding' is never downgraded
    const ws2 = problemWorkspace();
    ws2.getState().startProblem(parkingLot, defaults, true);
    const id2 = ws2.getState().activeBoardId;
    ws2.getState().addFile(id2, 'parking/Floor.java');
    ws2.getState().confirmAnswers(id2, parkingLot, defaults);
    expect(activeBoard(ws2.getState()).problem!.clarified).toBe('before-coding');
  });

  it('startFollowUp snapshots the code first, adds its tests, and only once', () => {
    const ws = problemWorkspace();
    ws.getState().startProblem(parkingLot, defaults, true);
    const id = ws.getState().activeBoardId;
    const before = activeBoard(ws.getState()).files;
    const van = parkingLot.followUps[0]!;
    expect(ws.getState().startFollowUp(id, van).ok).toBe(true);
    const board = activeBoard(ws.getState());
    expect(board.snapshots).toHaveLength(1);
    expect(board.snapshots[0]!.files).toEqual(before);
    expect(board.snapshots[0]!.label).toBe('Before follow-up: Add a van');
    expect(board.files.map((f) => f.path)).toContain('parking/VanFollowUpTest.java');
    expect(board.problem!.followUps).toEqual([
      {
        id: 'new-vehicle',
        startedAt: '2026-11-06T00:00:00.000Z',
        snapshotId: board.snapshots[0]!.id,
      },
    ]);
    expect(ws.getState().startFollowUp(id, van)).toEqual({
      ok: false,
      reason: 'Follow-up "Add a van" has already started',
    });
  });

  it('runs every problem test from the registry copies, hidden ones flagged, and saves the run', async () => {
    const ws = problemWorkspace();
    ws.getState().startProblem(parkingLot, defaults, true);
    const id = ws.getState().activeBoardId;
    // the user "weakens" the visible test on the board: scoring still uses the original
    ws.getState().setFileContent(id, 'parking/ParkingLotTest.java', 'class X {} // org.junit');
    const client = passingClient();
    const r = await runProblemTests(runContext(ws, client), id, parkingLot);
    expect(r).toEqual({ phase: 'done', tab: 'tests' });
    const req = client.requests[0]!;
    expect(req.files.map((f) => f.path)).not.toContain('parking/ParkingLotTest.java');
    expect(req.tests.visible).toEqual(parkingLot.tests.visible);
    expect(req.tests.hidden.map((f) => f.path)).toEqual([
      'parking/ParkingLotHiddenTest.java',
      'parking/ParkingLotConcurrencyTest.java',
    ]);
    const run = activeBoard(ws.getState()).problem!.lastRun!;
    expect(run.outcome).toBe('ok');
    expect(run.results.filter((t) => t.hidden)).toHaveLength(16);
    expect(run.results.filter((t) => !t.hidden)).toHaveLength(5);
    expect(activeBoard(ws.getState()).lastTests).toHaveLength(21);
  });

  it('follow-up tests that do not compile yet are reported, and the rest still runs', async () => {
    const ws = problemWorkspace();
    ws.getState().startProblem(parkingLot, defaults, true);
    const id = ws.getState().activeBoardId;
    ws.getState().startFollowUp(id, parkingLot.followUps[0]!);
    const passing = passingClient();
    const test = vi.fn<RunnerClient['test']>(async (req, signal) => {
      if (req.tests.visible.some((f) => f.path.endsWith('VanFollowUpTest.java'))) {
        const res: TestRunResponse = {
          outcome: 'compile-error',
          diagnostics: [
            {
              file: 'parking/VanFollowUpTest.java',
              line: 30,
              column: 23,
              endLine: 30,
              endColumn: 26,
              severity: 'error',
              message: 'cannot find symbol: class Van',
            },
          ],
          results: [],
          stdout: '',
          stderr: '',
        };
        return res;
      }
      return passing.test(req, signal);
    });
    const r = await runProblemTests(runContext(ws, { ...passing, test }), id, parkingLot);
    expect(r.phase).toBe('done');
    expect(test).toHaveBeenCalledTimes(2);
    const results = activeBoard(ws.getState()).problem!.lastRun!.results;
    expect(results.filter((t) => t.status === 'pass')).toHaveLength(21);
    expect(results.find((t) => t.status === 'error')).toEqual({
      name: 'VanFollowUpTest.(does not compile)',
      status: 'error',
      hidden: false,
      durationMs: 0,
      message:
        'Does not compile yet: cannot find symbol: class Van (parking/VanFollowUpTest.java:30)',
    });
  });

  it('offline: says how to start the runner and saves nothing', async () => {
    const ws = problemWorkspace();
    ws.getState().startProblem(parkingLot, defaults, true);
    const id = ws.getState().activeBoardId;
    const ctx = {
      ...runContext(ws, passingClient()),
      monitor: {
        check: vi.fn(async () => ({ state: 'offline' as const })),
        reportOffline: vi.fn(),
      },
    };
    expect((await runProblemTests(ctx, id, parkingLot)).phase).toBe('offline');
    expect(ctx.runs.getState().runs[id]!.message).toMatch(/pnpm runner/);
    expect(activeBoard(ws.getState()).problem!.lastRun).toBeUndefined();
  });

  it('the starter is not a solution: steps 3–9 are open and the score is only the answers', () => {
    const ws = problemWorkspace();
    ws.getState().startProblem(parkingLot, defaults, true);
    const { steps, score } = evaluateBoard(ws, ws.getState().activeBoardId, parkingLot);
    expect(steps.filter((s) => s.done).map((s) => s.id)).toEqual(['clarify']);
    expect(steps.find((s) => s.id === 'entities')!.detail).toBe('Missing: Floor, ParkingSpot');
    expect(score.total).toBe(20); // clarified (5) + no error findings (15)
  });

  for (const solution of parkingLot.referenceSolutions) {
    it(`J-F11 (fake runner): "${solution.name}" from blank to every step done and 100/100`, async () => {
      const ws = problemWorkspace();
      const log = await solveWith(parkingLot, solution, passingClient(), ws);
      expect(log.stages.map((s) => [s.id, s.total, s.phase])).toEqual([
        ['base', 85, 'done'], // the follow-up item is still pending
        ['new-vehicle', 100, 'done'],
        ['monthly-pass', 100, 'done'],
        ['ev-charging', 100, 'done'],
      ]);
      const { steps, score } = evaluateBoard(ws, log.boardId, parkingLot);
      expect(steps.filter((s) => !s.done)).toEqual([]);
      expect(score.items.every((i) => i.status === 'pass')).toBe(true);
      expect(score.items.find((i) => i.id === 'new-vehicle-type')!.detail).toMatch(
        /^Add a van: [01] existing files? changed/,
      );
    }, 30_000);
  }

  it('a follow-up that edits too many existing files loses its rubric points', async () => {
    const ws = problemWorkspace();
    const solution = parkingLot.referenceSolutions[0]!;
    const log = await solveWith(
      parkingLot,
      { ...solution, followUps: solution.followUps!.slice(0, 1) },
      passingClient(),
      ws,
    );
    // touch three more existing files for the van
    const files = activeBoard(ws.getState()).files;
    writeCode(
      ws,
      log.boardId,
      ['parking/Floor.java', 'parking/ParkingSpot.java', 'parking/HourlyFee.java'].map((p) => ({
        path: p,
        content: `${files.find((f) => f.path === p)!.content}\n// van tweak\nclass Tweak${p.length} {}\n`,
      })),
    );
    await runProblemTests(runContext(ws, passingClient()), log.boardId, parkingLot);
    const item = evaluateBoard(ws, log.boardId, parkingLot).score.items.find(
      (i) => i.id === 'new-vehicle-type',
    )!;
    expect(item.status).toBe('fail');
    expect(item.points).toBe(0);
    expect(item.detail).toBe(
      'Add a van: 4 existing files changed (parking/Floor.java, parking/HourlyFee.java, parking/ParkingSpot.java, parking/RateCard.java), 1 added',
    );
  }, 30_000);
});

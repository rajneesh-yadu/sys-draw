/**
 * J19: completeness of every LLD problem in the registry, without a runner. Each problem has the
 * guided steps in order, a starter with TODOs, visible + hidden tests (+ concurrency tests when a
 * concurrency step exists), at least two follow-ups with tests, and reference solutions that
 * cover every follow-up. Played through the real store with a runner that passes every test,
 * each reference ends with every automatic step done and 100/100; no stage has an error-level
 * finding. That the tests really pass is problems.runner.test.ts (needs JAVALAB_RUNNER_URL).
 */
import { describe, expect, it } from 'vitest';
import { registry } from '@/registry';
import { isStarterCode, referenceStages } from '@/problems';
import {
  evaluateBoard,
  passingClient,
  problemWorkspace,
  solveWith,
  testMethods,
} from './testing/lld';
import { activeBoard } from './workspace';

const problems = registry.lldProblems();
const count = (files: readonly { content: string }[]) =>
  files.reduce((n, f) => n + testMethods(f as never).length, 0);

describe('LLD problem library (J19)', () => {
  it('has the parking lot and the J19 problems', () => {
    expect(problems.map((p) => p.id)).toEqual(
      expect.arrayContaining([
        'lld.parking-lot',
        'lld.vending-machine',
        'lld.logger',
        'lld.lru-cache',
        'lld.library',
      ]),
    );
  });

  for (const p of problems) {
    describe(p.id, () => {
      it('is complete: steps, starter, tests, follow-ups, references', () => {
        const ids = p.steps.map((s) => s.id);
        for (const id of ['clarify', 'actors', 'entities', 'behaviour', 'implement', 'extend']) {
          expect(ids).toContain(id);
        }
        expect(ids.includes('concurrency')).toBe(!!p.tests.concurrency?.length);
        expect(p.requirements.functional.length).toBeGreaterThanOrEqual(3);
        expect(p.clarifyingQuestions.length).toBeGreaterThanOrEqual(5);
        expect(p.starter.some((f) => f.content.includes('TODO'))).toBe(true);
        expect(isStarterCode(p, [...p.starter, ...p.tests.visible])).toBe(true);
        expect(count(p.tests.visible)).toBeGreaterThanOrEqual(3);
        expect(count(p.tests.hidden)).toBeGreaterThanOrEqual(8);
        expect(p.followUps.length).toBeGreaterThanOrEqual(2);
        for (const f of p.followUps) expect(count(f.tests)).toBeGreaterThanOrEqual(2);
        expect(p.referenceSolutions.length).toBeGreaterThanOrEqual(1);
        for (const s of p.referenceSolutions) {
          expect(referenceStages(p, s).map((x) => x.id)).toEqual([
            'base',
            ...p.followUps.map((f) => f.id),
          ]);
          // a reference is code only: no test files
          expect(s.files.some((f) => /Test\.java$/.test(f.path))).toBe(false);
        }
      });

      for (const s of p.referenceSolutions) {
        it(`"${s.name}" ends with every automatic step done and 100/100`, async () => {
          const ws = problemWorkspace();
          const log = await solveWith(p, s, passingClient(), ws);
          expect(log.stages.map((x) => x.phase)).toEqual(log.stages.map(() => 'done'));
          expect(log.stages.at(-1)!.total).toBe(100);
          const ev = evaluateBoard(ws, log.boardId, p);
          const manual = new Set(p.steps.filter((x) => x.check.kind === 'manual').map((x) => x.id));
          expect(ev.steps.filter((x) => !x.done && !manual.has(x.id)).map((x) => x.id)).toEqual([]);
          expect(activeBoard(ws.getState()).problem!.followUps.length).toBe(p.followUps.length);
        });

        it(`"${s.name}" has no error-level finding at any stage`, () => {
          let files = new Map<string, string>();
          for (const stage of referenceStages(p, s)) {
            files = new Map([...files, ...stage.files.map((f) => [f.path, f.content] as const)]);
            const ws = problemWorkspace();
            ws.getState().startProblem(
              p,
              p.clarifyingQuestions.map((q) => q.defaultAnswer),
              true,
            );
            const id = ws.getState().activeBoardId;
            for (const [path, content] of files) {
              const b = ws.getState().data.boards[id]!;
              if (b.files.some((f) => f.path === path))
                ws.getState().setFileContent(id, path, content);
              else ws.getState().addFile(id, path, content);
            }
            const errors = evaluateBoard(ws, id, p).review.findings.filter(
              (f) => f.severity === 'error',
            );
            expect(errors.map((e) => `${stage.id}: ${e.ruleId}`)).toEqual([]);
          }
        });
      }
    });
  }
});

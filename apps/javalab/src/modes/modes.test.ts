/**
 * J20 mode controllers, without React: each of the seven on a real registry item, the host
 * (effects, attempts, completion), Interview timing, Predict streaks and weak topics.
 */
import { describe, expect, it } from 'vitest';
import {
  createModeStoreOf,
  createProgressStore,
  memoryProgressStorage,
  MIN_ATTEMPT_MS,
  type Attempt,
} from '@repo/platform';
import type { CodeBoard, ModeId, Practice, PracticeRun, ProblemProgress } from '@/core';
import { parseProject } from '@/model';
import { newProgress, problemBoardFiles } from '@/problems';
import { registry } from '@/registry';
import { reviewModel } from '@/rules';
import type { DebugState } from './controllers/debug';
import type { InterviewState } from './controllers/interview';
import type { LearnState } from './controllers/learn';
import type { PredictState } from './controllers/predict';
import type { RefactorState } from './controllers/refactor';
import {
  applySolution,
  attemptIdOf,
  createModeHost,
  FIRST_FOLLOW_UP_MS,
  INTERVIEW_MS,
  interviewSchedule,
  modeItems,
  modeRegistry,
  nextPredictItem,
  practiceBoardFiles,
  practiceTarget,
  predictItems,
  predictStreak,
  topicStrengths,
  type ModeContext,
  type ModeEffect,
  type ModeStateBase,
} from './index';

const T0 = Date.parse('2026-11-07T10:00:00.000Z');
const iso = (ms: number) => new Date(ms).toISOString();

function board(over: Partial<CodeBoard>): CodeBoard {
  return {
    id: 'b1',
    projectId: 'p1',
    kind: 'code',
    name: 'B',
    javaVersion: 21,
    files: [],
    mode: 'sandbox',
    breakpoints: [],
    snapshots: [],
    ...over,
  };
}

function ctxOf(b: CodeBoard, extra: Partial<ModeContext> = {}): ModeContext {
  const model = parseProject(b.files);
  return {
    board: b,
    registry,
    model,
    review: reviewModel(model),
    nowMs: T0,
    attempts: [],
    ...extra,
  };
}

/** A practice board for a registry item, as the store would make it. */
function practiceBoard(
  mode: ModeId,
  kind: Practice['kind'],
  id: string,
  p: Partial<Practice> = {},
) {
  const t = practiceTarget(registry, { kind, id })!;
  return board({
    mode,
    files: practiceBoardFiles(t),
    practice: { kind, id, startedAt: iso(T0), answers: {}, hints: 0, ...p },
  });
}

const mode = (id: ModeId) => modeRegistry.require(id);
const types = (effects: readonly ModeEffect[]) => effects.map((e) => e.type);

describe('mode registry', () => {
  it('has the seven modes in switcher order, each with its success rule', () => {
    expect(modeRegistry.list().map((m) => m.id)).toEqual([
      'learn',
      'sandbox',
      'guided-lld',
      'interview',
      'debug',
      'predict',
      'refactor',
    ]);
    expect(mode('interview').hintsAllowed).toBe(false);
    expect(mode('guided-lld').wantsProblem).toBe(true);
    for (const m of modeRegistry.list()) expect(m.success.length).toBeGreaterThan(3);
  });

  it('every mode but Sandbox has something to start on', () => {
    for (const m of modeRegistry.list()) {
      const items = modeItems(registry, m.id);
      if (m.id === 'sandbox') expect(items).toEqual([]);
      else expect(items.length, m.id).toBeGreaterThan(0);
    }
  });
});

describe('Learn', () => {
  const lesson = registry.lessons().find((l) => l.id === 'lesson.core.string-pool')!;
  const [q1, q2] = lesson.predict!;

  it('opens the trace, asks the predict-output quiz first and the other one at the end', () => {
    const c = ctxOf(practiceBoard('learn', 'lesson', lesson.id));
    const s = mode('learn').onEnter(c) as LearnState;
    expect(types(s.effects)).toEqual(['open-trace']);
    expect(s.quizzes.map((q) => [q.quiz.id, q.at, q.open])).toEqual([
      [q1!.id, 'start', true],
      [q2!.id, 'end', false],
    ]);
    expect(mode('learn').isComplete(s, c)).toBe(false);
  });

  it('narration follows the player; reaching the end opens the quiz; right answers pass', () => {
    const b = practiceBoard('learn', 'lesson', lesson.id, {
      answers: { [q1!.id]: ['wrong', q1!.answer] },
      furthestStep: 3,
    });
    let c = ctxOf(b, { player: { index: 2, count: 10 } });
    let s = mode('learn').onEnter(c) as LearnState;
    expect(s.narration).toBe(lesson.narration.find((n) => n.step === 2)!.text);
    expect(s.quizzes[1]!.open).toBe(false);
    c = ctxOf(b, { player: { index: 9, count: 10 } });
    s = mode('learn').onGraphChange(s, c) as LearnState;
    expect(s.effects).toContainEqual({ type: 'reached', step: 9 });
    expect(s.quizzes[1]!.open).toBe(true);
    s = mode('learn').onAction!(
      s,
      { type: 'answer', quizId: q2!.id, option: q2!.answer },
      c,
    ) as LearnState;
    expect(s.effects).toContainEqual({ type: 'answer', quizId: q2!.id, option: q2!.answer });

    const done = practiceBoard('learn', 'lesson', lesson.id, {
      answers: { [q1!.id]: ['wrong', q1!.answer], [q2!.id]: [q2!.answer] },
      furthestStep: 9,
    });
    const dc = ctxOf(done, { player: { index: 9, count: 10 } });
    const ds = mode('learn').onEnter(dc) as LearnState;
    expect(mode('learn').isComplete(ds, dc)).toBe(true);
    expect(mode('learn').score!(ds, dc)).toBe(50); // one of two right first time
    expect(types(ds.effects)).toEqual(['complete']);
    expect(mode('learn').subject!(ds, dc)).toEqual({
      kind: 'lesson',
      id: lesson.id,
      title: lesson.title,
    });
  });

  it('a pattern is learned by playing its example to the end', () => {
    const b = practiceBoard('learn', 'pattern', 'pattern.strategy', { furthestStep: 4 });
    const c = ctxOf(b, { player: { index: 4, count: 5 } });
    const s = mode('learn').onEnter(c) as LearnState;
    expect(s.complete).toBe(true);
    expect(mode('learn').subject!(s, c)?.kind).toBe('pattern');
  });
});

describe('Predict', () => {
  const items = predictItems(registry);
  const item = items[0]!;

  it('lists every lesson quiz and bank quiz with options; lesson quizzes use the lesson trace', () => {
    const count = registry
      .lessons()
      .flatMap((l) => l.predict ?? [])
      .filter((q) => q.options).length;
    // the J21 bank: every stand-alone quiz is playable (quizzes.catalog.test.ts checks each)
    expect(items).toHaveLength(count + registry.quizzes().length);
    expect(item.trace).toEqual({ ownerId: item.lesson!.id });
  });

  it('one answer, then the trace; first-try right scores 100', () => {
    const b = practiceBoard('predict', 'quiz', item.quiz.id);
    const c = ctxOf(b);
    let s = mode('predict').onEnter(c) as PredictState;
    expect(s.answered).toBe(false);
    expect(s.effects).toEqual([]);
    s = mode('predict').onAction!(
      s,
      { type: 'answer', option: item.quiz.answer },
      c,
    ) as PredictState;
    expect(types(s.effects)).toEqual(['answer', 'open-trace']);
    const answered = practiceBoard('predict', 'quiz', item.quiz.id, {
      answers: { [item.quiz.id]: [item.quiz.answer] },
    });
    const ac = ctxOf(answered);
    const as = mode('predict').onEnter(ac) as PredictState;
    expect(mode('predict').isComplete(as, ac)).toBe(true);
    expect(mode('predict').score!(as, ac)).toBe(100);
    // a second answer is ignored
    expect(mode('predict').onAction!(as, { type: 'answer', option: 'x' }, ac)).toBe(as);
  });

  it('streaks count first-try right answers in a row; next skips mastered questions', () => {
    const at = (i: number, score: number, completed = true): Attempt => ({
      id: `a${i}`,
      subjectKind: 'quiz',
      subjectId: items[i]!.quiz.id,
      title: 'q',
      mode: 'predict',
      boardId: 'b',
      startedAt: iso(T0 + i * 1000),
      durationMs: 1,
      completed,
      score,
    });
    expect(predictStreak([at(0, 100), at(1, 0), at(2, 100), at(3, 100)])).toEqual({
      current: 2,
      best: 2,
    });
    expect(predictStreak([at(0, 100), at(1, 0, false), at(2, 100)]).current).toBe(2);
    const next = nextPredictItem(items, [at(1, 100)], items[0]!.quiz.id);
    expect(next?.quiz.id).toBe(items[2]!.quiz.id);
    const c = ctxOf(practiceBoard('predict', 'quiz', items[0]!.quiz.id), {
      attempts: [at(1, 100)],
    });
    const s = mode('predict').onAction!(mode('predict').onEnter(c), { type: 'next' }, c);
    expect(s.effects).toEqual([{ type: 'load-quiz', quizId: items[2]!.quiz.id }]);
  });
});

function runOf(files: CodeBoard['files'], pass: boolean, hidden = false): PracticeRun {
  return {
    at: iso(T0),
    outcome: 'ok',
    results: [
      { name: 'T.a()', status: 'pass', hidden: false, durationMs: 1 },
      { name: 'T.b()', status: pass ? 'pass' : 'fail', hidden, durationMs: 1, message: 'x' },
    ],
    files: files.map((f) => ({ ...f })),
  };
}

describe('Debug', () => {
  const item = registry.debugItems().find((d) => d.id === 'debug.parking-npe')!;

  it('is solved when the item tests pass on the current code; hints cost points', () => {
    const b = practiceBoard('debug', 'debug', item.id);
    let s = mode('debug').onEnter(ctxOf(b)) as DebugState;
    expect(s.run.state).toBe('none');
    expect(s.solved).toBe(false);
    s = mode('debug').onAction!(s, { type: 'run' }, ctxOf(b)) as DebugState;
    expect(types(s.effects)).toEqual(['run-checks']);
    s = mode('debug').onAction!(s, { type: 'hint' }, ctxOf(b)) as DebugState;
    expect(types(s.effects)).toContain('reveal-hint');

    const failing = { ...b, practice: { ...b.practice!, lastRun: runOf(b.files, false) } };
    expect((mode('debug').onEnter(ctxOf(failing)) as DebugState).run.state).toBe('failing');

    const fixed = applySolution(b.files, item.solution);
    const solvedBoard = {
      ...b,
      files: fixed,
      practice: { ...b.practice!, hints: 1, lastRun: runOf(fixed, true) },
    };
    const sc = ctxOf(solvedBoard);
    const ss = mode('debug').onEnter(sc) as DebugState;
    expect(ss.solved).toBe(true);
    expect(types(ss.effects)).toEqual(['complete']);
    expect(mode('debug').score!(ss, sc)).toBe(80);

    // editing the code after the run makes it stale (not solved until it runs again)
    const edited = { ...solvedBoard, files: b.files };
    expect((mode('debug').onEnter(ctxOf(edited)) as DebugState).run.stale).toBe(true);
    expect((mode('debug').onEnter(ctxOf(edited)) as DebugState).solved).toBe(false);
  });
});

describe('Refactor', () => {
  const pattern = registry.patterns().find((p) => p.id === 'pattern.strategy')!;
  const ex = pattern.refactor!;

  it('needs green tests and every design check on the live code', () => {
    const b = practiceBoard('refactor', 'refactor', pattern.id);
    const s = mode('refactor').onEnter(ctxOf(b)) as RefactorState;
    expect(s.checks.length).toBe(ex.checks.length);
    expect(s.checks.some((c) => !c.ok)).toBe(true);
    // green tests on the starter are not enough
    const greenStarter = {
      ...b,
      practice: { ...b.practice!, lastRun: runOf(b.files, true, true) },
    };
    expect((mode('refactor').onEnter(ctxOf(greenStarter)) as RefactorState).solved).toBe(false);

    const files = [...ex.solution, ...ex.keepGreen];
    const done = { ...b, files, practice: { ...b.practice!, lastRun: runOf(files, true, true) } };
    const dc = ctxOf(done);
    const ds = mode('refactor').onEnter(dc) as RefactorState;
    expect(ds.checks.filter((c) => !c.ok)).toEqual([]);
    expect(ds.solved).toBe(true);
    expect(mode('refactor').score!(ds, dc)).toBe(100);
    expect(mode('refactor').subject!(ds, dc)).toMatchObject({ kind: 'pattern', id: pattern.id });
  });
});

describe('Guided LLD and Interview', () => {
  const problem = registry.lldProblems().find((p) => p.id === 'lld.parking-lot')!;
  const progress = (over: Partial<ProblemProgress> = {}): ProblemProgress => ({
    ...newProgress(problem, iso(T0)),
    ...over,
  });
  const problemBoard = (m: ModeId, p: ProblemProgress) =>
    board({ mode: m, files: problemBoardFiles(problem), problemId: problem.id, problem: p });

  it('Guided LLD counts steps and scores the rubric, on the problem', () => {
    const c = ctxOf(problemBoard('guided-lld', progress()));
    const s = mode('guided-lld').onEnter(c);
    expect(mode('guided-lld').isComplete(s, c)).toBe(false);
    expect(mode('guided-lld').subject!(s, c)).toEqual({
      kind: 'problem',
      id: problem.id,
      title: problem.title,
    });
  });

  it('schedules follow-ups from minute 20, every 8 minutes, never in the last 5', () => {
    expect(interviewSchedule(problem).map((s) => s.atMs / 60_000)).toEqual([20, 28, 36]);
    expect(interviewSchedule({ followUps: problem.followUps.slice(0, 1) }, 10 * 60_000)).toEqual([
      { id: problem.followUps[0]!.id, atMs: 5 * 60_000 },
    ]);
  });

  it('starts the clock, brings follow-ups on time, and finishes at 45 minutes', () => {
    const fresh = ctxOf(problemBoard('interview', progress()));
    const s0 = mode('interview').onEnter(fresh) as InterviewState;
    expect(s0.effects).toEqual([
      { type: 'start-interview', durationMs: INTERVIEW_MS, schedule: interviewSchedule(problem) },
    ]);
    const interview = {
      startedAt: iso(T0),
      durationMs: INTERVIEW_MS,
      schedule: interviewSchedule(problem),
    };
    const b = problemBoard('interview', progress({ interview }));
    // the host empties the queue after each hook
    let s = mode('interview').onTick!(
      { ...s0, effects: [] },
      ctxOf(b, { nowMs: T0 + 60_000 }),
    ) as InterviewState;
    expect(s.effects).toEqual([]);
    expect(s.clock?.remainingMs).toBe(44 * 60_000);
    s = mode('interview').onTick!(
      s,
      ctxOf(b, { nowMs: T0 + FIRST_FOLLOW_UP_MS }),
    ) as InterviewState;
    expect(s.effects).toEqual([{ type: 'start-follow-up', id: problem.followUps[0]!.id }]);
    s = mode('interview').onTick!(
      { ...s, effects: [] },
      ctxOf(b, { nowMs: T0 + INTERVIEW_MS + 1000 }),
    ) as InterviewState;
    expect(types(s.effects)).toEqual([
      'start-follow-up',
      'start-follow-up',
      'start-follow-up',
      'finish-interview',
    ]);
    const finished = problemBoard(
      'interview',
      progress({ interview: { ...interview, finishedAt: iso(T0 + 600_000), score: 35 } }),
    );
    const fc = ctxOf(finished, { nowMs: T0 + INTERVIEW_MS * 2 });
    const fs = mode('interview').onEnter(fc) as InterviewState;
    expect(fs.effects).toEqual([]);
    expect(fs.clock?.elapsedMs).toBe(600_000);
    expect(mode('interview').isComplete(fs, fc)).toBe(true);
    expect(mode('interview').score!(fs, fc)).toBe(35);
  });
});

describe('mode host', () => {
  it('publishes the session, performs effects once and records the attempt', () => {
    const modeStore = createModeStoreOf<ModeId>();
    const progress = createProgressStore(memoryProgressStorage());
    const performed: ModeEffect[] = [];
    const host = createModeHost({
      modes: modeRegistry,
      store: modeStore,
      progress,
      perform: (e) => performed.push(e),
    });
    const lesson = registry.lessons().find((l) => l.id === 'lesson.core.string-pool')!;
    const b = practiceBoard('learn', 'lesson', lesson.id);
    host.sync(ctxOf(b));
    expect(performed).toEqual([{ type: 'open-trace' }]);
    const session = modeStore.getState().session!;
    expect(session.modeId).toBe('learn');
    expect((session.state as ModeStateBase).effects).toEqual([]);
    // too short to count yet
    expect(progress.getState().attempts).toEqual([]);
    host.tick(ctxOf(b, { nowMs: T0 + MIN_ATTEMPT_MS + 1 }));
    const id = attemptIdOf(b.id, 'learn', { kind: 'lesson', id: lesson.id }, iso(T0));
    expect(progress.getState().attempts).toMatchObject([
      { id, subjectKind: 'lesson', mode: 'learn', completed: false },
    ]);

    // the same board solved: completed with its score, and it stays completed
    const done = {
      ...b,
      practice: {
        ...b.practice!,
        completedAt: iso(T0),
        answers: Object.fromEntries(lesson.predict!.map((q) => [q.id, [q.answer]])),
      },
    };
    host.sync(ctxOf(done, { nowMs: T0 + 20_000 }));
    expect(progress.getState().attempts[0]).toMatchObject({ completed: true, score: 100 });
    host.sync(ctxOf(b, { nowMs: T0 + 30_000 }));
    expect(progress.getState().attempts[0]).toMatchObject({ completed: true, score: 100 });

    // panel actions go to the controller
    performed.length = 0;
    host.act({ type: 'open-trace' }, ctxOf(b));
    expect(performed).toEqual([{ type: 'open-trace' }]);
  });

  it('Sandbox records nothing', () => {
    const progress = createProgressStore(memoryProgressStorage());
    const host = createModeHost({
      modes: modeRegistry,
      store: createModeStoreOf<ModeId>(),
      progress,
      perform: () => {},
    });
    host.sync(ctxOf(board({})));
    host.tick(ctxOf(board({}), { nowMs: T0 + 60_000 }));
    expect(progress.getState().attempts).toEqual([]);
  });
});

describe('weak topics', () => {
  const att = (
    kind: Attempt['subjectKind'],
    id: string,
    score: number | undefined,
    completed: boolean,
  ): Attempt => ({
    id: `${kind}:${id}`,
    subjectKind: kind,
    subjectId: id,
    title: id,
    mode: 'x',
    boardId: 'b',
    startedAt: iso(T0),
    durationMs: 20_000,
    completed,
    ...(score !== undefined ? { score } : {}),
  });

  it('ranks topics weakest first and suggests the next thing to practise there', () => {
    const quiz = predictItems(registry).find((p) => p.lesson?.track === 'collections')!;
    const rows = topicStrengths(registry, [
      att('quiz', quiz.quiz.id, 0, true),
      att('lesson', 'lesson.core.string-pool', 100, true),
      att('debug', 'debug.admin-check', undefined, false),
    ]);
    expect(rows.map((r) => [r.topic, r.strength, r.weak])).toEqual([
      ['collections', 0, true],
      ['core', 50, true],
    ]);
    expect(rows[0]!.suggestion).toMatchObject({ mode: 'learn', kind: 'lesson' });
    expect(rows[1]!.suggestion?.id).not.toBe('lesson.core.string-pool');
  });
});

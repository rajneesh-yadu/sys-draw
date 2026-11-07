/**
 * Practice items (J20): what Learn, Predict, Debug and Refactor boards are made of, how their own
 * tests are run, and how their success conditions are judged. Pure functions over the registry
 * and the board; the controllers and the app's run helper use them.
 */
import type { Attempt } from '@repo/platform';
import type {
  CodeBoard,
  DebugItem,
  JavaVersion,
  Lesson,
  LessonTrack,
  Pattern,
  Practice,
  PracticeRun,
  Quiz,
  RefactorExercise,
  SourceFile,
  TestResult,
} from '@/core';
import { sameCode } from '@/problems';
import type { JavaLabRegistry } from '@/registry';
import type { Review } from '@/rules';
import { isTestFile, splitTestFiles, type TestRequest } from '@/runner-client';

/** `files` with every solution file put in by path (replacing or adding). */
export function applySolution(
  files: readonly SourceFile[],
  solution: readonly SourceFile[],
): SourceFile[] {
  const out = new Map(files.map((f) => [f.path, f.content]));
  for (const f of solution) out.set(f.path, f.content);
  return [...out].map(([path, content]) => ({ path, content }));
}

// ---------------------------------------------------------------- Predict items

/** One Predict question: a quiz with the code it is about and the trace that answers it. */
export interface PredictItem {
  quiz: Quiz;
  /** The lesson it comes from (lesson quizzes), for the topic and the code. */
  lesson?: Lesson | undefined;
  files: SourceFile[];
  /** Registry id whose folder holds the trace, and the trace path; absent = no trace to watch. */
  trace?: { ownerId: string; path?: string | undefined } | undefined;
}

/**
 * Every quiz with options to choose from, lesson quizzes first (in palette order), then the
 * stand-alone quizzes. A lesson quiz without its own files is about the lesson's code, so the
 * lesson's trace shows the answer.
 */
export function predictItems(registry: JavaLabRegistry): PredictItem[] {
  const out: PredictItem[] = [];
  const lessons = [...registry.lessons()].sort(
    (a, b) => a.level - b.level || (a.id < b.id ? -1 : 1),
  );
  for (const lesson of lessons) {
    for (const quiz of lesson.predict ?? []) {
      if (!quiz.options?.length) continue;
      const trace = quiz.files
        ? quiz.trace
          ? { ownerId: lesson.id, path: quiz.trace }
          : undefined
        : { ownerId: lesson.id };
      out.push({ quiz, lesson, files: quiz.files ?? lesson.files, trace });
    }
  }
  const byId = new Map(lessons.map((l) => [l.id, l]));
  for (const quiz of [...registry.quizzes()].sort((a, b) => (a.id < b.id ? -1 : 1))) {
    if (!quiz.options?.length) continue;
    const lesson = quiz.lesson ? byId.get(quiz.lesson) : undefined;
    // A bank quiz without code of its own is about its lesson's code (and trace).
    if (!quiz.files && !lesson) continue;
    out.push({
      quiz,
      lesson,
      files: quiz.files ?? lesson!.files,
      trace: quiz.files ? (quiz.trace ? { ownerId: quiz.id } : undefined) : { ownerId: lesson!.id },
    });
  }
  return out;
}

/** The track a Predict item belongs to: its lesson's, else the quiz's own topic. */
export const predictTopic = (item: PredictItem): LessonTrack | undefined =>
  item.lesson?.track ?? item.quiz.topic;

export const findPredictItem = (registry: JavaLabRegistry, quizId: string) =>
  predictItems(registry).find((p) => p.quiz.id === quizId);

/** What the Predict helpers read from an attempt. */
export type AttemptLike = Pick<
  Attempt,
  'mode' | 'subjectKind' | 'subjectId' | 'completed' | 'score' | 'startedAt'
>;

/** Attempts whose subject is a quiz answered in Predict mode, oldest first. */
const predictAttempts = (attempts: readonly AttemptLike[]) =>
  [...attempts]
    .filter((a) => a.mode === 'predict' && a.subjectKind === 'quiz')
    .sort((a, b) => a.startedAt.localeCompare(b.startedAt));

/**
 * Predict streaks: answers in a row that were right first time (`current` counts back from the
 * latest finished answer), and the best run ever. Unfinished attempts don't break a streak.
 */
export function predictStreak(attempts: readonly AttemptLike[]): {
  current: number;
  best: number;
} {
  let run = 0;
  let best = 0;
  for (const a of predictAttempts(attempts)) {
    if (!a.completed) continue;
    run = a.score === 100 ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return { current: run, best };
}

/**
 * The next Predict question after `currentId`: the first one (in order, wrapping round) never
 * answered right first time; falls back to the next one when every answer was right.
 */
export function nextPredictItem(
  items: readonly PredictItem[],
  attempts: readonly AttemptLike[],
  currentId?: string,
): PredictItem | undefined {
  if (items.length === 0) return undefined;
  const right = new Set(
    predictAttempts(attempts)
      .filter((a) => a.completed && a.score === 100)
      .map((a) => a.subjectId),
  );
  const at = currentId ? items.findIndex((i) => i.quiz.id === currentId) : -1;
  const order = items.map((_, k) => items[(at + 1 + k) % items.length]!);
  return order.find((i) => i.quiz.id !== currentId && !right.has(i.quiz.id)) ?? order[0];
}

// ---------------------------------------------------------------- practice targets

export type PracticeTarget =
  | { kind: 'lesson'; item: Lesson }
  | { kind: 'pattern'; item: Pattern }
  | { kind: 'quiz'; item: PredictItem }
  | { kind: 'debug'; item: DebugItem }
  | { kind: 'refactor'; item: Pattern; exercise: RefactorExercise };

/** The registry item a practice board is about (undefined when it no longer exists). */
export function practiceTarget(
  registry: JavaLabRegistry,
  practice: Pick<Practice, 'kind' | 'id'>,
): PracticeTarget | undefined {
  switch (practice.kind) {
    case 'lesson': {
      const item = registry.lessons().find((l) => l.id === practice.id);
      return item && { kind: 'lesson', item };
    }
    case 'pattern': {
      const item = registry.patterns().find((p) => p.id === practice.id);
      return item && { kind: 'pattern', item };
    }
    case 'quiz': {
      const item = findPredictItem(registry, practice.id);
      return item && { kind: 'quiz', item };
    }
    case 'debug': {
      const item = registry.debugItems().find((d) => d.id === practice.id);
      return item && { kind: 'debug', item };
    }
    case 'refactor': {
      const item = registry.patterns().find((p) => p.id === practice.id);
      return item?.refactor ? { kind: 'refactor', item, exercise: item.refactor } : undefined;
    }
  }
}

export function targetTitle(t: PracticeTarget): string {
  switch (t.kind) {
    case 'lesson':
      return t.item.title;
    case 'pattern':
      return t.item.name;
    case 'quiz':
      return t.item.lesson ? `${t.item.lesson.title}: ${t.item.quiz.prompt}` : t.item.quiz.prompt;
    case 'debug':
      return t.item.title;
    case 'refactor':
      return t.exercise.title;
  }
}

/** The files a new practice board starts with. Debug: the buggy code and its tests. */
export function practiceBoardFiles(t: PracticeTarget): SourceFile[] {
  const files = (() => {
    switch (t.kind) {
      case 'lesson':
        return t.item.files;
      case 'pattern':
        return t.item.example;
      case 'quiz':
        return t.item.files;
      case 'debug':
        return [...t.item.files, ...t.item.tests];
      case 'refactor':
        return [...t.exercise.starter, ...t.exercise.keepGreen];
    }
  })();
  return files.map((f) => ({ ...f }));
}

/** A fresh practice record. */
export function newPractice(kind: Practice['kind'], id: string, startedAt: string): Practice {
  return { kind, id, startedAt, answers: {}, hints: 0 };
}

// ---------------------------------------------------------------- checks (Debug, Refactor)

/** The item's own test groups: visible ones go on the board, hidden ones only to the runner. */
export function practiceTests(
  t: PracticeTarget,
): { visible: SourceFile[]; hidden: SourceFile[] } | undefined {
  if (t.kind === 'debug') return { visible: t.item.tests, hidden: [] };
  if (t.kind === 'refactor') return { visible: t.exercise.keepGreen, hidden: t.exercise.goal };
  return undefined;
}

/**
 * The `/test` request for a Debug or Refactor board: the board's code (its own test files left
 * out, so editing or deleting a test cannot fake a pass) with the item's registry tests.
 */
export function practiceTestRequest(
  t: PracticeTarget,
  files: readonly SourceFile[],
  javaVersion: JavaVersion,
): TestRequest | undefined {
  const tests = practiceTests(t);
  if (!tests) return undefined;
  return {
    files: splitTestFiles(files).code,
    javaVersion,
    tests,
    // the deadlock and race items run several threads for a few seconds
    limits: { timeoutMs: 30_000 },
  };
}

/** True when the code (test files left aside) changed since the run. */
export function practiceRunIsStale(run: PracticeRun, files: readonly SourceFile[]): boolean {
  const code = (fs: readonly SourceFile[]) => fs.filter((f) => !isTestFile(f));
  const before = new Map(code(run.files).map((f) => [f.path, f.content]));
  const now = code(files);
  return (
    now.length !== before.size ||
    now.some((f) => {
      const c = before.get(f.path);
      return c === undefined || !sameCode(c, f.content);
    })
  );
}

export interface RunStatus {
  /** 'none' = not run yet. */
  state: 'none' | 'compile-error' | 'timeout' | 'failing' | 'passing';
  stale: boolean;
  passed: number;
  total: number;
  failing: TestResult[];
  /** Hidden tests (Refactor goal tests) passed / total. */
  hiddenPassed: number;
  hiddenTotal: number;
}

export function runStatus(run: PracticeRun | undefined, files: readonly SourceFile[]): RunStatus {
  if (!run) {
    return {
      state: 'none',
      stale: false,
      passed: 0,
      total: 0,
      failing: [],
      hiddenPassed: 0,
      hiddenTotal: 0,
    };
  }
  const passed = run.results.filter((r) => r.status === 'pass').length;
  const hidden = run.results.filter((r) => r.hidden);
  const failing = run.results.filter((r) => r.status !== 'pass');
  const state =
    run.outcome === 'compile-error'
      ? 'compile-error'
      : run.outcome === 'timeout'
        ? 'timeout'
        : failing.length === 0 && run.results.length > 0
          ? 'passing'
          : 'failing';
  return {
    state,
    stale: practiceRunIsStale(run, files),
    passed,
    total: run.results.length,
    failing,
    hiddenPassed: hidden.filter((r) => r.status === 'pass').length,
    hiddenTotal: hidden.length,
  };
}

export interface DesignCheck {
  check: string;
  ok: boolean;
  label: string;
  detail: string;
}

/**
 * A Refactor exercise's design checks on the live code: a rule id must report nothing, a
 * `pattern:<slug>` must be detected with at least medium confidence (same as the J18 catalog).
 */
export function designChecks(
  ex: RefactorExercise,
  review: Pick<Review, 'findings' | 'patterns'>,
  registry: Pick<JavaLabRegistry, 'get'>,
): DesignCheck[] {
  return ex.checks.map((check) => {
    if (check.startsWith('pattern:')) {
      const slug = check.slice('pattern:'.length);
      const found = review.patterns.find((m) => m.pattern === slug && m.confidence !== 'low');
      const name = found?.name ?? slug.replace(/-/g, ' ');
      return {
        check,
        ok: found !== undefined,
        label: `Uses ${name}`,
        detail: found
          ? `Detected (${found.confidence} confidence).`
          : 'Not detected in the code yet.',
      };
    }
    const findings = review.findings.filter((f) => f.ruleId === check);
    const rule = registry.get(check) as { title?: string } | undefined;
    return {
      check,
      ok: findings.length === 0,
      label: `No "${rule?.title ?? check}" finding`,
      detail:
        findings.length === 0
          ? 'Clean.'
          : findings
              .map((f) => f.message)
              .slice(0, 2)
              .join(' '),
    };
  });
}

/** Score of a solved Debug or Refactor item: 100, minus 20 per hint, never below 40. */
export const hintedScore = (hints: number) => Math.max(40, 100 - 20 * hints);

/** Is `board` a practice board of this kind with a target that still exists? */
export function boardTarget(
  registry: JavaLabRegistry,
  board: Pick<CodeBoard, 'practice'>,
): PracticeTarget | undefined {
  return board.practice ? practiceTarget(registry, board.practice) : undefined;
}

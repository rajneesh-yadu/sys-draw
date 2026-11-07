/** Helpers shared by the controllers (not a controller: no default export). */
import type { ModeSubject } from '@repo/platform';
import type { CodeBoard, LldProblem } from '@/core';
import { type ProblemInputs } from '@/problems';
import { boardTarget, targetTitle, type PracticeTarget } from './practice';
import type { ModeContext, ModeEffect } from './types';

/** The practice target of the board when it is of one of `kinds`. */
export function targetOf<K extends PracticeTarget['kind']>(
  ctx: ModeContext,
  kinds: readonly K[],
): Extract<PracticeTarget, { kind: K }> | undefined {
  const t = boardTarget(ctx.registry, ctx.board);
  return t && (kinds as readonly string[]).includes(t.kind)
    ? (t as Extract<PracticeTarget, { kind: K }>)
    : undefined;
}

export function subjectOf(t: PracticeTarget | undefined): ModeSubject | undefined {
  if (!t) return undefined;
  const title = targetTitle(t);
  switch (t.kind) {
    case 'lesson':
      return { kind: 'lesson', id: t.item.id, title };
    case 'pattern':
    case 'refactor':
      return { kind: 'pattern', id: t.item.id, title };
    case 'quiz':
      return { kind: 'quiz', id: t.item.quiz.id, title };
    case 'debug':
      return { kind: 'debug', id: t.item.id, title };
  }
}

/** `complete` once, the first time the success condition holds. */
export const completeOnce = (board: CodeBoard, done: boolean): ModeEffect[] =>
  done && board.practice && !board.practice.completedAt ? [{ type: 'complete' }] : [];

/** The LLD problem of a problem board, if the registry still has it. */
export function problemOfBoard(ctx: ModeContext): LldProblem | undefined {
  const id = ctx.board.problem?.problemId;
  return id ? ctx.registry.lldProblems().find((p) => p.id === id) : undefined;
}

/** What the LLD step checks and the rubric read (same as the problem column). */
export function problemInputs(ctx: ModeContext): ProblemInputs | undefined {
  const problem = problemOfBoard(ctx);
  const progress = ctx.board.problem;
  if (!problem || !progress) return undefined;
  return {
    problem,
    progress,
    files: ctx.board.files,
    snapshots: ctx.board.snapshots,
    model: ctx.model,
    findings: ctx.review.findings,
    patterns: ctx.review.patterns,
  };
}

/** Effects without repeats (a derived effect may already wait in the queue). */
export function uniqueEffects(effects: readonly ModeEffect[]): ModeEffect[] {
  const seen = new Set<string>();
  return effects.filter((e) => {
    const k = JSON.stringify(e);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

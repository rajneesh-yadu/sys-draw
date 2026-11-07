/**
 * Refactor: turn working code into a pattern ("replace this switch with Strategy") while its
 * tests stay green. Checks: the keep-green tests and the goal tests (sent only to the runner)
 * pass on the current code, and every design check holds on the live CodeModel.
 */
import { defineMode } from '@repo/platform';
import type { Pattern, RefactorExercise } from '@/core';
import { completeOnce, subjectOf, targetOf, uniqueEffects } from '../controller-kit';
import {
  designChecks,
  hintedScore,
  runStatus,
  type DesignCheck,
  type RunStatus,
} from '../practice';
import type { ModeContext, ModeEffect, ModeStateBase } from '../types';

export interface RefactorState extends ModeStateBase {
  pattern?: Pattern | undefined;
  exercise?: RefactorExercise | undefined;
  run: RunStatus;
  checks: DesignCheck[];
  hintsShown: number;
  /** Tests pass on the current code and every design check holds. */
  solved: boolean;
  score: number | undefined;
}

function derive(ctx: ModeContext, effects: ModeEffect[] = []): RefactorState {
  const t = targetOf(ctx, ['refactor'] as const);
  const practice = ctx.board.practice;
  const run = runStatus(practice?.lastRun, ctx.board.files);
  const checks = t ? designChecks(t.exercise, ctx.review, ctx.registry) : [];
  const now = t !== undefined && run.state === 'passing' && !run.stale && checks.every((c) => c.ok);
  const solved = t !== undefined && (practice?.completedAt !== undefined || now);
  const hintsShown = Math.min(practice?.hints ?? 0, t?.exercise.hints.length ?? 0);
  return {
    effects: uniqueEffects([...effects, ...completeOnce(ctx.board, now)]),
    pattern: t?.item,
    exercise: t?.exercise,
    run,
    checks,
    hintsShown,
    solved,
    score: solved ? hintedScore(hintsShown) : undefined,
  };
}

export default defineMode<RefactorState, ModeContext, 'refactor'>({
  id: 'refactor',
  label: 'Refactor',
  description: 'Turn given code into a pattern while keeping its tests green.',
  help: 'Keep-green tests guard the behaviour; goal tests and design checks look for the pattern.',
  success: 'Tests pass and the target rule is satisfied.',
  order: 7,
  hintsAllowed: true,
  wantsProblem: false,
  onEnter: (ctx) => derive(ctx),
  onGraphChange: (s, ctx) => derive(ctx, s.effects),
  onSimResult: (s, ctx) => derive(ctx, s.effects),
  onAction(s, action, ctx) {
    if (action.type === 'run') return derive(ctx, [...s.effects, { type: 'run-checks' }]);
    if (action.type === 'hint' && s.exercise && s.hintsShown < s.exercise.hints.length) {
      return derive(ctx, [...s.effects, { type: 'reveal-hint' }]);
    }
    return s;
  },
  isComplete: (s) => s.solved,
  score: (s) => s.score,
  subject: (_s, ctx) => subjectOf(targetOf(ctx, ['refactor'] as const)),
});

/**
 * Debug: code with one hidden bug and its symptom. Find it, fix it, and run the item's tests
 * (the registry's copies, so a deleted test cannot pass). Success: every test passes on the
 * current code. Hints cost points.
 */
import { defineMode } from '@repo/platform';
import type { DebugItem } from '@/core';
import { completeOnce, subjectOf, targetOf, uniqueEffects } from '../controller-kit';
import { hintedScore, runStatus, type RunStatus } from '../practice';
import type { ModeContext, ModeEffect, ModeStateBase } from '../types';

export interface DebugState extends ModeStateBase {
  item?: DebugItem | undefined;
  run: RunStatus;
  hintsShown: number;
  solved: boolean;
  score: number | undefined;
}

function derive(ctx: ModeContext, effects: ModeEffect[] = []): DebugState {
  const t = targetOf(ctx, ['debug'] as const);
  const practice = ctx.board.practice;
  const run = runStatus(practice?.lastRun, ctx.board.files);
  const passing = run.state === 'passing' && !run.stale;
  const solved = t !== undefined && (practice?.completedAt !== undefined || passing);
  const hintsShown = Math.min(practice?.hints ?? 0, t?.item.hints.length ?? 0);
  return {
    effects: uniqueEffects([...effects, ...completeOnce(ctx.board, t !== undefined && passing)]),
    item: t?.item,
    run,
    hintsShown,
    solved,
    score: solved ? hintedScore(hintsShown) : undefined,
  };
}

export default defineMode<DebugState, ModeContext, 'debug'>({
  id: 'debug',
  label: 'Debug',
  description: 'Code with a hidden bug and its symptom: make the failing test pass.',
  help: 'Read the symptom, run the tests, trace a failing one; hints cost points.',
  success: 'Failing test now passes.',
  order: 5,
  hintsAllowed: true,
  wantsProblem: false,
  onEnter: (ctx) => derive(ctx),
  onGraphChange: (s, ctx) => derive(ctx, s.effects),
  onSimResult: (s, ctx) => derive(ctx, s.effects),
  onAction(s, action, ctx) {
    if (action.type === 'run') return derive(ctx, [...s.effects, { type: 'run-checks' }]);
    if (action.type === 'hint' && s.item && s.hintsShown < s.item.hints.length) {
      return derive(ctx, [...s.effects, { type: 'reveal-hint' }]);
    }
    return s;
  },
  isComplete: (s) => s.solved,
  score: (s) => s.score,
  subject: (_s, ctx) => subjectOf(targetOf(ctx, ['debug'] as const)),
});

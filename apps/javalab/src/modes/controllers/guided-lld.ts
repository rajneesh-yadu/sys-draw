/**
 * Guided LLD: an LLD problem's nine steps with hints and live checks (the J15 problem column is
 * the UI). Success: every step's check passes; the score is the rubric.
 */
import { defineMode } from '@repo/platform';
import { checkSteps, scoreRubric } from '@/problems';
import { problemInputs } from '../controller-kit';
import type { ModeContext, ModeStateBase } from '../types';

export interface GuidedState extends ModeStateBase {
  stepsDone: number;
  steps: number;
  score: number | undefined;
  tested: boolean;
}

function derive(ctx: ModeContext): GuidedState {
  const x = problemInputs(ctx);
  if (!x) return { effects: [], stepsDone: 0, steps: 0, score: undefined, tested: false };
  const steps = checkSteps(x);
  const score = scoreRubric(x);
  return {
    effects: [],
    stepsDone: steps.filter((s) => s.done).length,
    steps: steps.length,
    score: score.total,
    tested: score.tested,
  };
}

export default defineMode<GuidedState, ModeContext, 'guided-lld'>({
  id: 'guided-lld',
  label: 'Guided LLD',
  description: "Work through an LLD problem's nine steps with hints.",
  help: 'Each step has instructions, hints and a check; run the problem tests to score.',
  success: "Each step's check passes.",
  order: 3,
  hintsAllowed: true,
  wantsProblem: true,
  onEnter: derive,
  onGraphChange: (_s, ctx) => derive(ctx),
  onSimResult: (_s, ctx) => derive(ctx),
  isComplete: (s) => s.steps > 0 && s.stepsDone === s.steps,
  score: (s) => (s.tested ? s.score : undefined),
  subject: (_s, ctx) => {
    const x = problemInputs(ctx);
    return x ? { kind: 'problem', id: x.problem.id, title: x.problem.title } : undefined;
  },
});

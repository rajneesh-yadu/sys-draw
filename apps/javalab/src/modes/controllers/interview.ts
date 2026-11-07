/**
 * Interview: the same LLD problem against a 45-minute clock, with no hints and no reference
 * solutions until the end. Follow-ups arrive at set times (interview.ts); when the time is up
 * (or the user finishes) the rubric score is kept. Success: the rubric score.
 */
import { defineMode } from '@repo/platform';
import { scoreRubric } from '@/problems';
import { problemInputs, uniqueEffects } from '../controller-kit';
import { INTERVIEW_MS, interviewClock, interviewSchedule, type InterviewClock } from '../interview';
import type { ModeContext, ModeEffect, ModeStateBase } from '../types';

export interface InterviewState extends ModeStateBase {
  started: boolean;
  clock?: InterviewClock | undefined;
  finished: boolean;
  /** Live rubric total (kept score once finished). */
  score: number | undefined;
}

function derive(ctx: ModeContext, effects: ModeEffect[] = []): InterviewState {
  const x = problemInputs(ctx);
  const interview = ctx.board.problem?.interview;
  if (!x) return { effects, started: false, finished: false, score: undefined };
  if (!interview) {
    return {
      effects: uniqueEffects([
        ...effects,
        {
          type: 'start-interview',
          durationMs: INTERVIEW_MS,
          schedule: interviewSchedule(x.problem, INTERVIEW_MS),
        },
      ]),
      started: false,
      finished: false,
      score: undefined,
    };
  }
  const clock = interviewClock(interview, ctx.nowMs);
  const live = scoreRubric(x).total;
  const auto: ModeEffect[] = [];
  if (!interview.finishedAt) {
    const started = new Set(x.progress.followUps.map((f) => f.id));
    for (const id of clock.due) if (!started.has(id)) auto.push({ type: 'start-follow-up', id });
    if (clock.over) auto.push({ type: 'finish-interview', score: live });
  }
  return {
    effects: uniqueEffects([...effects, ...auto]),
    started: true,
    clock,
    finished: interview.finishedAt !== undefined,
    score: interview.score ?? live,
  };
}

export default defineMode<InterviewState, ModeContext, 'interview'>({
  id: 'interview',
  label: 'Interview',
  description: 'The same problem against a 45-minute clock; follow-ups arrive on their own.',
  help: 'No hints and no reference solutions until you finish; the rubric scores you.',
  success: 'Rubric score.',
  order: 4,
  hintsAllowed: false,
  wantsProblem: true,
  onEnter: (ctx) => derive(ctx),
  onGraphChange: (s, ctx) => derive(ctx, s.effects),
  onSimResult: (s, ctx) => derive(ctx, s.effects),
  onTick: (s, ctx) => derive(ctx, s.effects),
  onAction(s, action, ctx) {
    if (action.type === 'finish' && s.started && !s.finished) {
      const x = problemInputs(ctx);
      return derive(ctx, [
        ...s.effects,
        { type: 'finish-interview', score: x ? scoreRubric(x).total : 0 },
      ]);
    }
    return s;
  },
  isComplete: (s) => s.finished,
  score: (s) => (s.finished ? s.score : undefined),
  subject: (_s, ctx) => {
    const x = problemInputs(ctx);
    return x ? { kind: 'problem', id: x.problem.id, title: x.problem.title } : undefined;
  },
});

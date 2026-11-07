/**
 * Predict: read a snippet, choose the output (or the answer), then watch the recorded trace.
 * One board walks through the questions: "Next question" loads the next one not yet answered
 * right first time. Success: an answer; a first-try right answer scores 100 and extends the
 * streak (counted over the recorded Predict attempts). In a random practice set (J21) "Next"
 * walks the set instead, and the panel shows the set's score when every question is answered.
 */
import { defineMode } from '@repo/platform';
import { completeOnce, subjectOf, targetOf, uniqueEffects } from '../controller-kit';
import { nextPredictItem, predictItems, predictStreak, type PredictItem } from '../practice';
import { nextInSet, setProgress, type SetProgress } from '../practice-set';
import { attemptIdOf, type ModeContext, type ModeEffect, type ModeStateBase } from '../types';

export interface PredictState extends ModeStateBase {
  item?: PredictItem | undefined;
  chosen: string[];
  answered: boolean;
  /** The first answer was right. */
  correct: boolean;
  /** Streak before this question, and the best ever (from recorded attempts). */
  streak: number;
  best: number;
  /** How many questions there are, and how many were ever answered right first time. */
  total: number;
  mastered: number;
  hasTrace: boolean;
  /** The practice set this question belongs to, if any (J21). */
  set?: SetProgress | undefined;
  /** Set questions answered wrong first time, with the lesson that explains each (J21). */
  missed: { quizId: string; prompt: string; lesson?: { id: string; title: string } | undefined }[];
}

function derive(ctx: ModeContext, effects: ModeEffect[] = []): PredictState {
  const t = targetOf(ctx, ['quiz'] as const);
  const chosen = (t && ctx.board.practice?.answers[t.item.quiz.id]) || [];
  const answered = chosen.length > 0;
  const correct = t !== undefined && chosen[0] === t.item.quiz.answer;
  // The streak before this question: leave this question's own attempt out.
  const own =
    t && ctx.board.practice
      ? attemptIdOf(
          ctx.board.id,
          'predict',
          { kind: 'quiz', id: t.item.quiz.id },
          ctx.board.practice.startedAt,
        )
      : '';
  const { current, best } = predictStreak(ctx.attempts.filter((a) => a.id !== own));
  const all = predictItems(ctx.registry);
  const set = ctx.board.practice?.set
    ? setProgress(ctx.board.practice.set, ctx.board.practice.id)
    : undefined;
  const mastered = new Set(
    ctx.attempts
      .filter((a) => a.mode === 'predict' && a.completed && a.score === 100)
      .map((a) => a.subjectId),
  );
  return {
    effects: uniqueEffects([...effects, ...completeOnce(ctx.board, answered)]),
    item: t?.item,
    chosen,
    answered,
    correct,
    streak: current,
    best,
    total: all.length,
    mastered: all.filter((p) => mastered.has(p.quiz.id)).length,
    hasTrace: t?.item.trace !== undefined,
    set,
    missed: (set?.missed ?? []).flatMap((id) => {
      const p = all.find((x) => x.quiz.id === id);
      return p
        ? [
            {
              quizId: id,
              prompt: p.quiz.prompt,
              lesson: p.lesson && { id: p.lesson.id, title: p.lesson.title },
            },
          ]
        : [];
    }),
  };
}

export default defineMode<PredictState, ModeContext, 'predict'>({
  id: 'predict',
  label: 'Predict',
  description: 'Choose the output, then watch the trace. Keep the streak going.',
  help: 'Read the code, pick an answer; the recorded trace then shows why.',
  success: 'Correct answer; streak tracked.',
  order: 6,
  hintsAllowed: false,
  wantsProblem: false,
  onEnter: (ctx) => derive(ctx),
  onGraphChange: (s, ctx) => derive(ctx, s.effects),
  onSimResult: (s, ctx) => derive(ctx, s.effects),
  onAction(s, action, ctx) {
    if (action.type === 'answer' && s.item && !s.answered && typeof action.option === 'string') {
      const effects: ModeEffect[] = [
        ...s.effects,
        { type: 'answer', quizId: s.item.quiz.id, option: action.option },
      ];
      if (s.hasTrace) effects.push({ type: 'open-trace' });
      return derive(ctx, effects);
    }
    if (action.type === 'open-trace' && s.hasTrace) {
      return derive(ctx, [...s.effects, { type: 'open-trace' }]);
    }
    if (action.type === 'next' && ctx.board.practice?.set) {
      const id = nextInSet(ctx.board.practice.set, s.item?.quiz.id);
      return id ? derive(ctx, [...s.effects, { type: 'load-quiz', quizId: id }]) : s;
    }
    if (action.type === 'new-set') {
      const set = ctx.board.practice?.set;
      const topic = typeof action.topic === 'string' ? action.topic : (set?.topic ?? 'all');
      const size = typeof action.size === 'number' ? action.size : (set?.ids.length ?? 10);
      return derive(ctx, [
        ...s.effects,
        { type: 'start-set', topic: topic as SetProgress['topic'], size },
      ]);
    }
    if (action.type === 'open-lesson' && typeof action.lessonId === 'string') {
      return derive(ctx, [...s.effects, { type: 'open-lesson', lessonId: action.lessonId }]);
    }
    if (action.type === 'next') {
      const next = nextPredictItem(predictItems(ctx.registry), ctx.attempts, s.item?.quiz.id);
      return next ? derive(ctx, [...s.effects, { type: 'load-quiz', quizId: next.quiz.id }]) : s;
    }
    return s;
  },
  isComplete: (s) => s.answered,
  score: (s) => (s.answered ? (s.correct ? 100 : 0) : undefined),
  subject: (_s, ctx) => subjectOf(targetOf(ctx, ['quiz'] as const)),
});

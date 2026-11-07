/**
 * Learn: play a lesson (or a pattern's example) — code, recorded trace and narration — pausing
 * at predict points. A lesson's predict-output quizzes are asked before the trace is played
 * ("predict, then see"); its other quizzes once the trace reaches the end. Success: every quiz
 * answered right (a lesson without quizzes, or a pattern: the trace played to the end).
 */
import { defineMode } from '@repo/platform';
import type { Quiz } from '@/core';
import { completeOnce, subjectOf, targetOf, uniqueEffects } from '../controller-kit';
import type { ModeContext, ModeEffect, ModeStateBase } from '../types';

export interface LearnQuiz {
  quiz: Quiz;
  /** 'start' = a predict point before playing; 'end' = after the trace. */
  at: 'start' | 'end';
  /** Shown now (start quizzes always, end quizzes once the end was reached). */
  open: boolean;
  chosen: string[];
  correct: boolean;
  /** Right on the first try (what the score counts). */
  firstTry: boolean;
}

export interface LearnState extends ModeStateBase {
  kind?: 'lesson' | 'pattern' | undefined;
  id?: string | undefined;
  title: string;
  /** Narration of the current step (the latest one at or before it). */
  narration?: string | undefined;
  step: number;
  count: number;
  furthest: number;
  reachedEnd: boolean;
  quizzes: LearnQuiz[];
  complete: boolean;
  score: number | undefined;
}

function derive(ctx: ModeContext, effects: ModeEffect[] = []): LearnState {
  const t = targetOf(ctx, ['lesson', 'pattern'] as const);
  const practice = ctx.board.practice;
  const step = ctx.player?.index ?? 0;
  const count = ctx.player?.count ?? 0;
  const furthest = Math.max(practice?.furthestStep ?? 0, ctx.player ? step : 0);
  const reachedEnd = count > 0 && furthest >= count - 1;
  if (!t || !practice) {
    return {
      effects,
      title: 'No lesson on this board',
      step,
      count,
      furthest,
      reachedEnd,
      quizzes: [],
      complete: false,
      score: undefined,
    };
  }
  const lesson = t.kind === 'lesson' ? t.item : undefined;
  const quizzes: LearnQuiz[] = (lesson?.predict ?? []).map((quiz) => {
    const chosen = practice.answers[quiz.id] ?? [];
    const at = quiz.kind === 'predict-output' ? 'start' : 'end';
    return {
      quiz,
      at,
      open: at === 'start' || reachedEnd || chosen.length > 0,
      chosen,
      correct: chosen.includes(quiz.answer),
      firstTry: chosen[0] === quiz.answer,
    };
  });
  const narration = lesson
    ? [...lesson.narration]
        .sort((a, b) => a.step - b.step)
        .filter((n) => n.step <= step)
        .pop()?.text
    : undefined;
  const complete =
    practice.completedAt !== undefined ||
    (quizzes.length > 0 ? quizzes.every((q) => q.correct) : reachedEnd);
  const score = !complete
    ? undefined
    : quizzes.length > 0
      ? Math.round((100 * quizzes.filter((q) => q.firstTry).length) / quizzes.length)
      : 100;
  const auto: ModeEffect[] = [];
  if (ctx.player && step > (practice.furthestStep ?? 0)) auto.push({ type: 'reached', step });
  auto.push(...completeOnce(ctx.board, complete));
  return {
    effects: uniqueEffects([...effects, ...auto]),
    kind: t.kind,
    id: t.item.id,
    title: t.kind === 'lesson' ? t.item.title : t.item.name,
    narration,
    step,
    count,
    furthest,
    reachedEnd,
    quizzes,
    complete,
    score,
  };
}

export default defineMode<LearnState, ModeContext, 'learn'>({
  id: 'learn',
  label: 'Learn',
  description: 'Play a lesson: code, trace and narration, with predict points.',
  help: 'Narration follows the trace; predict the output before playing, then answer the quiz.',
  success: 'Lesson quiz passed.',
  order: 1,
  hintsAllowed: true,
  wantsProblem: false,
  onEnter: (ctx) => derive(ctx, ctx.player ? [] : [{ type: 'open-trace' }]),
  onGraphChange: (s, ctx) => derive(ctx, s.effects),
  onSimResult: (s, ctx) => derive(ctx, s.effects),
  onAction(s, action, ctx) {
    if (action.type === 'answer') {
      const q = s.quizzes.find((x) => x.quiz.id === action.quizId);
      if (!q || q.correct || typeof action.option !== 'string') return s;
      return derive(ctx, [
        ...s.effects,
        { type: 'answer', quizId: q.quiz.id, option: action.option },
      ]);
    }
    if (action.type === 'open-trace') return derive(ctx, [...s.effects, { type: 'open-trace' }]);
    return s;
  },
  isComplete: (s) => s.complete,
  score: (s) => s.score,
  subject: (_s, ctx) => subjectOf(targetOf(ctx, ['lesson', 'pattern'] as const)),
});

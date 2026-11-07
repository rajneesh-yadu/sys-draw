/** Predict mode panel: the question, one answer, the streak, then the trace and the next one. */
import { uiClasses } from '@repo/platform/ui';
import type { ModeAction } from '@repo/platform';
import type { PredictState } from '../controllers/predict';
import { QuizOptions } from './common';

export function PredictPanel({ state, act }: { state: PredictState; act(a: ModeAction): void }) {
  const q = state.item?.quiz;
  const streak = state.answered ? (state.correct ? state.streak + 1 : 0) : state.streak;
  return (
    <div data-testid="predict-panel" className="flex flex-col gap-3 text-xs">
      <div className="flex items-start gap-2">
        <div>
          <h2 className="text-sm font-semibold">Predict</h2>
          <p className="text-slate-500">
            {state.mastered}/{state.total} answered right first time
          </p>
        </div>
        <span
          data-testid="predict-streak"
          className="ml-auto rounded bg-amber-100 px-2 py-0.5 font-semibold text-amber-900 dark:bg-amber-900 dark:text-amber-100"
          title={`Best streak: ${Math.max(state.best, streak)}`}
        >
          Streak {streak}
        </span>
      </div>
      {!q ? (
        <p className="text-slate-500">This question is no longer in the registry.</p>
      ) : (
        <>
          {state.item?.lesson && <p className="text-slate-500">From: {state.item.lesson.title}</p>}
          <p className="font-medium">{q.prompt}</p>
          <QuizOptions
            quiz={q}
            chosen={state.chosen}
            locked={state.answered}
            onAnswer={(option) => act({ type: 'answer', option })}
          />
          {state.answered && (
            <div role="status" data-testid="predict-result" className="flex flex-col gap-1">
              <p
                className={
                  state.correct
                    ? 'font-medium text-emerald-700 dark:text-emerald-400'
                    : 'font-medium text-red-700 dark:text-red-400'
                }
              >
                {state.correct ? 'Right!' : `Not this time. The answer: ${q.answer}`}
              </p>
              <p className="text-slate-600 dark:text-slate-300">{q.explanation}</p>
              {state.hasTrace ? (
                <button
                  type="button"
                  className={uiClasses.button}
                  onClick={() => act({ type: 'open-trace' })}
                >
                  Watch the trace again
                </button>
              ) : (
                <p className="text-slate-500">No trace for this one: the code is the answer.</p>
              )}
            </div>
          )}
        </>
      )}
      <button
        type="button"
        className={state.answered ? uiClasses.primary : uiClasses.button}
        onClick={() => act({ type: 'next' })}
      >
        {state.answered ? 'Next question' : 'Skip'}
      </button>
    </div>
  );
}

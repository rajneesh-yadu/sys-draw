/**
 * Predict mode panel: the question, one answer, the streak, then the trace and the next one.
 * In a practice set (J21) it also shows "Question 3 of 10" and, at the end, the set's score with
 * the lessons to read for the questions missed.
 */
import { uiClasses } from '@repo/platform/ui';
import type { ModeAction } from '@repo/platform';
import type { PredictState } from '../controllers/predict';
import { QuizOptions } from './common';

const linkClass = 'text-left text-indigo-700 underline hover:no-underline dark:text-indigo-300';

export function PredictPanel({ state, act }: { state: PredictState; act(a: ModeAction): void }) {
  const q = state.item?.quiz;
  const streak = state.answered ? (state.correct ? state.streak + 1 : 0) : state.streak;
  const set = state.set;
  const lesson = state.item?.lesson;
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
      {set && (
        <p
          data-testid="predict-set"
          className="rounded bg-slate-100 px-2 py-1 text-slate-700 dark:bg-slate-800 dark:text-slate-200"
        >
          Practice set · {set.label}: question {set.position || '–'} of {set.size} · {set.right}{' '}
          right so far
        </p>
      )}
      {!q ? (
        <p role="status" className="text-slate-500">
          This question is no longer in the registry. Pick another one from the Predict list.
        </p>
      ) : (
        <>
          {lesson && <p className="text-slate-500">From: {lesson.title}</p>}
          <p className="font-medium">{q.prompt}</p>
          <QuizOptions
            quiz={q}
            chosen={state.chosen}
            locked={state.answered}
            onAnswer={(option) => act({ type: 'answer', option })}
            numbered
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
              {lesson && (
                <button
                  type="button"
                  data-testid="predict-lesson"
                  className={linkClass}
                  onClick={() => act({ type: 'open-lesson', lessonId: lesson.id })}
                >
                  Explained in the lesson: {lesson.title}
                </button>
              )}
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
      {set?.done ? (
        <SetSummary state={state} act={act} />
      ) : (
        <button
          type="button"
          className={state.answered ? uiClasses.primary : uiClasses.button}
          onClick={() => act({ type: 'next' })}
          aria-keyshortcuts="N"
        >
          {state.answered ? 'Next question' : 'Skip'}
        </button>
      )}
    </div>
  );
}

function SetSummary({ state, act }: { state: PredictState; act(a: ModeAction): void }) {
  const set = state.set!;
  return (
    <section
      data-testid="predict-set-summary"
      aria-label="Practice set result"
      className="flex flex-col gap-1.5 rounded border border-slate-200 p-2 dark:border-slate-700"
    >
      <p className="font-semibold">
        Set finished: {set.right}/{set.size} right ({set.score}%)
      </p>
      {state.missed.length > 0 ? (
        <>
          <p className="text-slate-500">Read these before the next set:</p>
          <ul className="flex flex-col gap-1">
            {state.missed.map((m) => (
              <li key={m.quizId}>
                <span className="block whitespace-pre-wrap">{m.prompt}</span>
                {m.lesson ? (
                  <button
                    type="button"
                    className={linkClass}
                    onClick={() => act({ type: 'open-lesson', lessonId: m.lesson!.id })}
                  >
                    Lesson: {m.lesson.title}
                  </button>
                ) : (
                  <span className="text-slate-500">No lesson for this one yet.</span>
                )}
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="text-emerald-700 dark:text-emerald-400">A clean sweep.</p>
      )}
      <button
        type="button"
        className={uiClasses.primary}
        onClick={() => act({ type: 'new-set' })}
        aria-keyshortcuts="N"
      >
        New set on {set.label}
      </button>
    </section>
  );
}

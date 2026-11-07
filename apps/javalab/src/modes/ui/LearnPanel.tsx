/** Learn mode panel: narration of the current step, predict points and the lesson quiz. */
import { uiClasses } from '@repo/platform/ui';
import type { ModeAction } from '@repo/platform';
import type { LearnState } from '../controllers/learn';
import { Done, QuizOptions, Section } from './common';

export function LearnPanel({
  state,
  act,
  hasPlayer,
}: {
  state: LearnState;
  act(a: ModeAction): void;
  hasPlayer: boolean;
}) {
  const start = state.quizzes.filter((q) => q.at === 'start');
  const end = state.quizzes.filter((q) => q.at === 'end');
  const predictFirst = start.some((q) => !q.correct && q.chosen.length === 0);
  return (
    <div data-testid="learn-panel" className="flex flex-col gap-3 text-xs">
      <div>
        <h2 className="text-sm font-semibold">{state.title}</h2>
        <p className="text-slate-500">
          Learn · {state.kind === 'pattern' ? 'pattern example' : 'lesson'}
          {state.count > 0 ? ` · step ${state.step + 1}/${state.count}` : ''}
        </p>
      </div>
      {state.complete && (
        <Done>
          {state.quizzes.length > 0
            ? `Lesson quiz passed${state.score !== undefined ? ` · ${state.score}% first try` : ''}.`
            : 'You played the whole trace.'}
        </Done>
      )}
      {!hasPlayer && (
        <button
          type="button"
          className={uiClasses.button}
          onClick={() => act({ type: 'open-trace' })}
        >
          Open the recorded trace
        </button>
      )}
      {start.length > 0 && (
        <Section title="Predict first">
          {predictFirst && (
            <p className="text-amber-700 dark:text-amber-400">
              Before you play the trace: what will this program print?
            </p>
          )}
          {start.map((q) => (
            <QuizBlock key={q.quiz.id} q={q} act={act} />
          ))}
        </Section>
      )}
      <Section title="Narration">
        <p data-testid="narration" className="rounded bg-slate-50 p-2 dark:bg-slate-900">
          {state.narration ??
            (state.kind === 'pattern'
              ? 'Step through the example and watch the roles call each other.'
              : 'Press step to start.')}
        </p>
      </Section>
      {end.length > 0 && (
        <Section title="Quiz">
          {end.some((q) => q.open) ? (
            end.filter((q) => q.open).map((q) => <QuizBlock key={q.quiz.id} q={q} act={act} />)
          ) : (
            <p className="text-slate-500">Play the trace to the end to unlock the quiz.</p>
          )}
        </Section>
      )}
    </div>
  );
}

function QuizBlock({ q, act }: { q: LearnState['quizzes'][number]; act(a: ModeAction): void }) {
  const wrong = q.chosen.length > 0 && !q.correct;
  return (
    <div data-testid="quiz" data-quiz={q.quiz.id} className="flex flex-col gap-1">
      <p className="font-medium">{q.quiz.prompt}</p>
      <QuizOptions
        quiz={q.quiz}
        chosen={q.chosen}
        locked={q.correct}
        onAnswer={(option) => act({ type: 'answer', quizId: q.quiz.id, option })}
      />
      {wrong && <p className="text-red-700 dark:text-red-400">Not quite — try again.</p>}
      {q.correct && <p className="text-slate-600 dark:text-slate-300">{q.quiz.explanation}</p>}
    </div>
  );
}

/** Small pieces shared by the mode panels. */
import type { ReactNode } from 'react';
import { uiClasses } from '@repo/platform/ui';
import type { Quiz } from '@/core';

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-1.5">
      <h3 className={uiClasses.sectionTitle}>{title}</h3>
      {children}
    </section>
  );
}

export function Done({ children }: { children: ReactNode }) {
  return (
    <p
      role="status"
      data-testid="mode-success"
      className="rounded bg-emerald-50 px-2 py-1 font-medium text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"
    >
      {children}
    </p>
  );
}

/**
 * A quiz's options as buttons. Options keep their line breaks (predict-output answers are
 * multi-line). After an answer the right option is marked, and the chosen wrong ones.
 */
export function QuizOptions({
  quiz,
  chosen,
  locked,
  onAnswer,
  numbered = false,
}: {
  quiz: Quiz;
  chosen: readonly string[];
  /** No more answers (answered right, or Predict's one answer). */
  locked: boolean;
  onAnswer(option: string): void;
  /** Show 1, 2, 3… before the options (the number keys answer, J21). */
  numbered?: boolean;
}) {
  const answered = chosen.length > 0;
  return (
    <div role="group" aria-label={quiz.prompt} className="flex flex-col gap-1">
      {(quiz.options ?? []).map((o, i) => {
        const picked = chosen.includes(o);
        const right = o === quiz.answer;
        const show = answered && (locked || picked);
        const tone = !show
          ? 'border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-900'
          : right && (locked || picked)
            ? 'border-emerald-400 bg-emerald-50 dark:border-emerald-700 dark:bg-emerald-950'
            : picked
              ? 'border-red-300 bg-red-50 dark:border-red-800 dark:bg-red-950'
              : 'border-slate-200 dark:border-slate-700';
        return (
          <button
            key={o}
            type="button"
            disabled={locked || picked}
            aria-pressed={picked}
            data-correct={show ? String(right) : undefined}
            onClick={() => onAnswer(o)}
            aria-keyshortcuts={numbered && i < 9 ? String(i + 1) : undefined}
            className={`flex gap-2 rounded border px-2 py-1 text-left font-mono text-[11px] whitespace-pre-wrap ${tone}`}
          >
            {numbered && i < 9 && (
              <span aria-hidden="true" className="shrink-0 font-sans text-slate-500">
                {i + 1}
              </span>
            )}
            <span>{o}</span>
          </button>
        );
      })}
    </div>
  );
}

export function TestSummary({
  state,
  passed,
  total,
  stale,
  failing,
}: {
  state: string;
  passed: number;
  total: number;
  stale: boolean;
  failing: readonly { name: string; message?: string | undefined; hidden: boolean }[];
}) {
  if (state === 'none') return <p className="text-slate-500">Not run yet.</p>;
  if (state === 'compile-error')
    return <p className="text-red-700 dark:text-red-400">The code does not compile.</p>;
  return (
    <div data-testid="practice-tests" data-state={state} className="flex flex-col gap-1">
      <p className={state === 'passing' ? 'text-emerald-700 dark:text-emerald-400' : ''}>
        {passed}/{total} tests pass
        {state === 'timeout' ? ' (stopped at the time limit)' : ''}
        {stale ? ' — code changed since, run again' : ''}
      </p>
      {failing.slice(0, 4).map((f) => (
        <p key={f.name} className="text-red-700 dark:text-red-400">
          ✗ {f.hidden ? 'goal: ' : ''}
          {f.name}
          {f.message ? `: ${f.message}` : ''}
        </p>
      ))}
    </div>
  );
}

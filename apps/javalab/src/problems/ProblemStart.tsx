/**
 * Problem start screen (step 1 of the LLD workflow): the requirements and the clarifying
 * questions with their default answers, editable. Also used to edit the answers later.
 */
import { useState } from 'react';
import { uiClasses } from '@repo/platform/ui';
import type { LldProblem } from '@/core';
import { changedAnswers } from './progress';

const LEVEL = ['', 'Basic', 'Easy', 'Medium', 'Hard', 'Expert'];

export function Requirements({ problem }: { problem: LldProblem }) {
  const r = problem.requirements;
  const section = (title: string, items: readonly string[]) =>
    items.length > 0 && (
      <div>
        <h4 className="font-medium text-slate-700 dark:text-slate-200">{title}</h4>
        <ul className="ml-4 list-disc space-y-0.5">
          {items.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
      </div>
    );
  return (
    <div data-testid="problem-requirements" className="space-y-2">
      {section('Functional', r.functional)}
      {section('Non-functional', r.nonFunctional)}
      {section('Out of scope', r.outOfScope)}
    </div>
  );
}

export function ProblemStart({
  problem,
  initialAnswers,
  editing = false,
  existing = [],
  onStart,
  onContinue,
  onCancel,
}: {
  problem: LldProblem;
  initialAnswers?: readonly string[] | undefined;
  /** Editing the answers of a started problem (no "skip", no "continue"). */
  editing?: boolean;
  /** Boards already started from this problem. */
  existing?: readonly { id: string; name: string }[];
  /** `confirmed` = the user reviewed the answers (false: skipped the questions). */
  onStart(answers: string[], confirmed: boolean): void;
  onContinue?: ((boardId: string) => void) | undefined;
  onCancel(): void;
}) {
  const [answers, setAnswers] = useState<string[]>(() =>
    problem.clarifyingQuestions.map((q, i) => initialAnswers?.[i] ?? q.defaultAnswer),
  );
  const changed = new Set(changedAnswers(problem, answers));
  const set = (i: number, v: string) => setAnswers((a) => a.map((x, j) => (j === i ? v : x)));

  return (
    <div data-testid="problem-start" className="flex max-h-[70vh] flex-col gap-3 p-4 text-xs">
      <p className="text-slate-500">
        {LEVEL[problem.level]} · {problem.tags.join(', ')}
      </p>
      {!editing && existing.length > 0 && onContinue && (
        <div className={uiClasses.banner}>
          You already started this problem:{' '}
          {existing.map((b) => (
            <button
              key={b.id}
              type="button"
              className="mr-2 underline"
              onClick={() => onContinue(b.id)}
            >
              continue “{b.name}”
            </button>
          ))}
        </div>
      )}
      <div className="min-h-0 flex-1 space-y-3 overflow-auto pr-1">
        {!editing && <Requirements problem={problem} />}
        <div>
          <h4 className="font-medium text-slate-700 dark:text-slate-200">Clarifying questions</h4>
          <p className="mb-2 text-slate-500">
            Ask these before you design. The defaults are what the tests check; change an answer to
            record what you would agree with your interviewer.
          </p>
          <ol className="space-y-2">
            {problem.clarifyingQuestions.map((q, i) => (
              <li key={q.q} data-testid="clarifying-question">
                <label className="block">
                  <span className="text-slate-700 dark:text-slate-200">
                    {i + 1}. {q.q}
                  </span>
                  {q.options ? (
                    <select
                      className={`${uiClasses.field} mt-0.5 w-full`}
                      value={answers[i]}
                      onChange={(e) => set(i, e.target.value)}
                    >
                      {q.options.map((o) => (
                        <option key={o} value={o}>
                          {o}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      className={`${uiClasses.field} mt-0.5 w-full`}
                      value={answers[i]}
                      onChange={(e) => set(i, e.target.value)}
                    />
                  )}
                </label>
                {changed.has(i) && (
                  <p className="mt-0.5 text-amber-700 dark:text-amber-400">
                    Not the default: the hidden tests still check “{q.defaultAnswer}”.
                  </p>
                )}
              </li>
            ))}
          </ol>
        </div>
      </div>
      <div className="flex justify-end gap-2">
        <button type="button" className={uiClasses.button} onClick={onCancel}>
          Cancel
        </button>
        {!editing && (
          <button
            type="button"
            className={uiClasses.button}
            title="Start coding without confirming the answers (costs the 'clarified' rubric points)"
            onClick={() => onStart(answers, false)}
          >
            Skip questions
          </button>
        )}
        <button type="button" className={uiClasses.primary} onClick={() => onStart(answers, true)}>
          {editing ? 'Save answers' : 'Confirm answers and start'}
        </button>
      </div>
    </div>
  );
}

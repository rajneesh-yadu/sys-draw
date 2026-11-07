/**
 * The guided LLD panel (J15): the nine steps with their live checks, step helpers (actors and use
 * cases editor, noun extraction, follow-ups), test runs and the rubric. Pure view: the app passes
 * the evaluated state in and turns the callbacks into store actions.
 */
import { useState, type ReactNode } from 'react';
import { uiClasses } from '@repo/platform/ui';
import type { GuidedStep, LldProblem, ProblemProgress } from '@/core';
import type { followUpStatus, RubricScore, StepStatus } from './evaluate';
import { highlightNouns, extractNouns } from './nouns';
import { changedAnswers } from './progress';
import type { GroupResult } from './tests';

export type FollowUpRow = ReturnType<typeof followUpStatus>[number];

export interface ProblemPanelProps {
  problem: LldProblem;
  progress: ProblemProgress;
  steps: readonly StepStatus[];
  score: RubricScore;
  groups: readonly GroupResult[];
  followUps: readonly FollowUpRow[];
  /** Simple names of the types in the code (noun helper marks existing classes). */
  typeNames: ReadonlySet<string>;
  running: boolean;
  /** The board's run status line. */
  runMessage?: string | undefined;
  onRunTests(): void;
  onUpdate(update: (p: ProblemProgress) => ProblemProgress): void;
  onEditAnswers(): void;
  onCreateClass(name: string): void;
  onShowPatterns(): void;
  onStartFollowUp(id: string): void;
  onCompare(): void;
  /**
   * Interview mode (J20): `false` hides the hints, the reference comparison and the follow-up
   * start button (follow-ups arrive on the interview clock). Default: Guided LLD, all shown.
   */
  guided?: boolean | undefined;
}

const STATUS_ICON = { pass: '✓', partial: '◐', fail: '✗', pending: '·' } as const;
const STATUS_COLOR = {
  pass: 'text-emerald-600 dark:text-emerald-400',
  partial: 'text-amber-600 dark:text-amber-400',
  fail: 'text-red-600 dark:text-red-400',
  pending: 'text-slate-500 dark:text-slate-400',
} as const;

export function ProblemPanel(props: ProblemPanelProps) {
  const { problem, progress, steps, score, running } = props;
  const doneCount = steps.filter((s) => s.done).length;
  return (
    <div data-testid="problem-panel" className="flex flex-col gap-3 text-xs">
      <div>
        <h2 className="text-sm font-semibold">{problem.title}</h2>
        <p className="text-slate-500">
          {props.guided === false ? 'Interview' : 'Guided LLD'} · {doneCount}/{steps.length} steps
          done
        </p>
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          className={uiClasses.primary}
          disabled={running}
          onClick={props.onRunTests}
          title="Visible, hidden and concurrency tests, plus the follow-ups you started"
        >
          {running ? 'Running…' : 'Run problem tests'}
        </button>
        <span
          data-testid="problem-score"
          className="ml-auto rounded bg-slate-100 px-2 py-0.5 font-semibold dark:bg-slate-800"
          title={score.tested ? 'Rubric score' : 'Run the problem tests to score the tests'}
        >
          {score.total}/100
        </span>
      </div>
      {props.runMessage && <p className="text-slate-500">{props.runMessage}</p>}

      <ol aria-label="Steps" className="flex flex-col gap-1">
        {problem.steps.map((step, i) => (
          <StepItem
            key={step.id}
            index={i}
            step={step}
            status={steps[i]!}
            open={progress.currentStep === step.id}
            next={problem.steps[i + 1]}
            {...props}
          />
        ))}
      </ol>

      <Rubric score={score} />

      {props.guided !== false && (
        <button type="button" className={uiClasses.button} onClick={props.onCompare}>
          Compare with the reference solutions
        </button>
      )}
    </div>
  );
}

function StepItem({
  index,
  step,
  status,
  open,
  next,
  ...props
}: ProblemPanelProps & {
  index: number;
  step: GuidedStep;
  status: StepStatus;
  open: boolean;
  next: GuidedStep | undefined;
}) {
  const { progress, onUpdate } = props;
  const shown = progress.hints[step.id] ?? 0;
  const select = (id: GuidedStep['id']) => onUpdate((p) => ({ ...p, currentStep: id }));
  return (
    <li
      data-testid="problem-step"
      data-step={step.id}
      data-done={status.done}
      className={`rounded border ${open ? 'border-indigo-300 dark:border-indigo-700' : 'border-slate-200 dark:border-slate-800'}`}
    >
      <button
        type="button"
        aria-expanded={open}
        onClick={() => select(step.id)}
        className="flex w-full items-center gap-2 px-2 py-1 text-left"
      >
        <span
          aria-label={status.done ? 'done' : 'not done'}
          className={`w-3 font-bold ${status.done ? STATUS_COLOR.pass : 'text-slate-300 dark:text-slate-600'}`}
        >
          {status.done ? '✓' : '○'}
        </span>
        <span className="font-medium">
          {index + 1}. {step.title}
        </span>
      </button>
      {open && (
        <div className="space-y-2 px-2 pb-2">
          <p className="text-slate-600 dark:text-slate-300">{step.instructions}</p>
          <StepHelper step={step} {...props} />
          <p
            data-testid="step-check"
            className={status.done ? uiClasses.okText : 'text-slate-500 dark:text-slate-400'}
          >
            {status.detail}
          </p>
          {(props.guided === false ? [] : step.hints.slice(0, shown)).map((h) => (
            <p
              key={h}
              data-testid="step-hint"
              className="rounded bg-amber-50 px-2 py-1 text-amber-900 dark:bg-amber-950 dark:text-amber-200"
            >
              {h}
            </p>
          ))}
          <div className="flex flex-wrap gap-1">
            {props.guided !== false && shown < step.hints.length && (
              <button
                type="button"
                className={uiClasses.button}
                onClick={() =>
                  onUpdate((p) => ({ ...p, hints: { ...p.hints, [step.id]: shown + 1 } }))
                }
              >
                Hint ({step.hints.length - shown} left)
              </button>
            )}
            {step.check.kind === 'manual' && (
              <button
                type="button"
                className={uiClasses.button}
                onClick={() =>
                  onUpdate((p) => ({
                    ...p,
                    ticked: p.ticked.includes(step.id)
                      ? p.ticked.filter((t) => t !== step.id)
                      : [...p.ticked, step.id],
                  }))
                }
              >
                {status.done ? 'Not done yet' : 'Mark done'}
              </button>
            )}
            {next && (
              <button type="button" className={uiClasses.button} onClick={() => select(next.id)}>
                Next: {next.title}
              </button>
            )}
          </div>
        </div>
      )}
    </li>
  );
}

function StepHelper({ step, ...props }: ProblemPanelProps & { step: GuidedStep }) {
  switch (step.id) {
    case 'clarify': {
      const changed = changedAnswers(props.problem, props.progress.answers).length;
      return (
        <div className="flex items-center gap-2">
          <span className="text-slate-500">
            {props.problem.clarifyingQuestions.length} questions
            {changed > 0 ? `, ${changed} answer${changed === 1 ? '' : 's'} not the default` : ''}
          </span>
          <button type="button" className={uiClasses.button} onClick={props.onEditAnswers}>
            {props.progress.clarified ? 'Review answers' : 'Answer the questions'}
          </button>
        </div>
      );
    }
    case 'actors':
      return (
        <>
          <ListEditor
            label="Actors"
            items={props.progress.actors}
            suggestions={props.problem.actors ?? []}
            onChange={(actors) => props.onUpdate((p) => ({ ...p, actors }))}
          />
          <ListEditor
            label="Use cases"
            items={props.progress.useCases}
            suggestions={props.problem.useCases ?? []}
            onChange={(useCases) => props.onUpdate((p) => ({ ...p, useCases }))}
          />
        </>
      );
    case 'entities':
      return (
        <NounHelper
          problem={props.problem}
          typeNames={props.typeNames}
          onCreate={props.onCreateClass}
        />
      );
    case 'patterns':
      return (
        <button type="button" className={uiClasses.button} onClick={props.onShowPatterns}>
          Show the pattern overlay
        </button>
      );
    case 'implement':
    case 'concurrency':
      return <GroupSummary groups={props.groups} />;
    case 'extend':
      return <FollowUps {...props} />;
    default:
      return null;
  }
}

/** Editable list with suggestion chips (actors, use cases). */
export function ListEditor({
  label,
  items,
  suggestions,
  onChange,
}: {
  label: string;
  items: readonly string[];
  suggestions: readonly string[];
  onChange(items: string[]): void;
}) {
  const [draft, setDraft] = useState('');
  const add = (x: string) => {
    const v = x.trim();
    if (v && !items.includes(v)) onChange([...items, v]);
  };
  const unused = suggestions.filter((s) => !items.includes(s));
  return (
    <div data-testid={`list-${label.toLowerCase().replace(/\s+/g, '-')}`}>
      <h4 className="font-medium">{label}</h4>
      <ul className="my-1 flex flex-wrap gap-1">
        {items.map((x) => (
          <li
            key={x}
            className="flex items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 dark:bg-slate-800"
          >
            {x}
            <button
              type="button"
              aria-label={`Remove ${x}`}
              className="text-slate-500 dark:text-slate-400 hover:text-red-600"
              onClick={() => onChange(items.filter((i) => i !== x))}
            >
              ×
            </button>
          </li>
        ))}
      </ul>
      <form
        className="flex gap-1"
        onSubmit={(e) => {
          e.preventDefault();
          add(draft);
          setDraft('');
        }}
      >
        <input
          aria-label={`New ${label.toLowerCase().replace(/s$/, '')}`}
          className={`${uiClasses.field} min-w-0 flex-1`}
          value={draft}
          placeholder="Add…"
          onChange={(e) => setDraft(e.target.value)}
        />
        <button type="submit" className={uiClasses.button}>
          Add
        </button>
      </form>
      {unused.length > 0 && (
        <div className="mt-1 flex flex-wrap gap-1">
          {unused.map((s) => (
            <button
              key={s}
              type="button"
              className="rounded border border-dashed border-slate-300 px-1.5 py-0.5 text-slate-500 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-900"
              onClick={() => add(s)}
            >
              + {s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Requirements with their nouns highlighted; a noun click creates its class. */
export function NounHelper({
  problem,
  typeNames,
  onCreate,
}: {
  problem: LldProblem;
  typeNames: ReadonlySet<string>;
  onCreate(className: string): void;
}) {
  const texts = [...problem.requirements.functional, ...problem.requirements.nonFunctional];
  const nouns = extractNouns(texts);
  const classOf = new Map(nouns.map((n) => [n.noun, n.className]));
  const chip = (className: string, children: ReactNode, key?: string) => {
    const exists = typeNames.has(className);
    return (
      <button
        key={key}
        type="button"
        disabled={exists}
        title={exists ? `${className} exists` : `Create class ${className}`}
        onClick={() => onCreate(className)}
        className={`rounded px-0.5 ${exists ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200' : 'bg-indigo-100 text-indigo-900 hover:bg-indigo-200 dark:bg-indigo-950 dark:text-indigo-200'}`}
      >
        {children}
      </button>
    );
  };
  return (
    <div data-testid="noun-helper" className="space-y-1">
      <ul className="space-y-1 text-slate-600 dark:text-slate-300">
        {texts.map((t) => (
          <li key={t}>
            {highlightNouns(t).map((part, i) =>
              part.noun ? (
                chip(classOf.get(part.noun)!, part.text, `${i}`)
              ) : (
                <span key={i}>{part.text}</span>
              ),
            )}
          </li>
        ))}
      </ul>
      <p className="text-slate-500">Candidate classes (click to create, green = exists):</p>
      <div data-testid="noun-chips" className="flex flex-wrap gap-1">
        {nouns.map((n) =>
          chip(n.className, `${typeNames.has(n.className) ? '✓' : '+'} ${n.className}`, n.noun),
        )}
      </div>
    </div>
  );
}

function GroupSummary({ groups }: { groups: readonly GroupResult[] }) {
  return (
    <ul data-testid="test-groups" className="space-y-0.5">
      {groups.map((g) => {
        const status =
          g.total === 0
            ? 'pending'
            : g.passed === g.total
              ? 'pass'
              : g.passed > 0
                ? 'partial'
                : 'fail';
        return (
          <li key={g.id} className="flex gap-2">
            <span className={`w-3 ${STATUS_COLOR[status]}`}>{STATUS_ICON[status]}</span>
            <span>{g.label}</span>
            <span className="ml-auto text-slate-500">
              {g.total === 0 ? 'not run' : `${g.passed}/${g.total}`}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function FollowUps({ problem, followUps, onStartFollowUp, guided }: ProblemPanelProps) {
  const next = followUps.find((f) => !f.started);
  return (
    <div data-testid="follow-ups" className="space-y-2">
      {followUps
        .filter((f) => f.started)
        .map((f) => {
          const fu = problem.followUps.find((x) => x.id === f.id)!;
          const c = f.changes;
          return (
            <div
              key={f.id}
              data-testid="follow-up"
              data-id={f.id}
              className="rounded bg-slate-50 p-2 dark:bg-slate-900"
            >
              <h4 className="font-medium">
                <span className={f.testsPass ? STATUS_COLOR.pass : STATUS_COLOR.pending}>
                  {f.testsPass ? '✓' : '○'}
                </span>{' '}
                {fu.title}
              </h4>
              <p className="text-slate-600 dark:text-slate-300">{fu.prompt}</p>
              <p className="mt-1 text-slate-500" data-testid="follow-up-changes">
                {c
                  ? `Since it started: ${c.changed.length} existing file${c.changed.length === 1 ? '' : 's'} changed${c.changed.length ? ` (${c.changed.join(', ')})` : ''}, ${c.added.length} added${c.deleted.length ? `, ${c.deleted.length} deleted` : ''}.`
                  : ''}
                {!f.tested
                  ? ' Run the problem tests to check it.'
                  : f.testsPass
                    ? ''
                    : ' Its tests fail.'}
              </p>
            </div>
          );
        })}
      {next && guided === false ? (
        <p className="text-slate-500">Follow-ups arrive on the interview clock.</p>
      ) : next ? (
        <button
          type="button"
          className={uiClasses.primary}
          onClick={() => onStartFollowUp(next.id)}
          title="Snapshots your code, then adds the follow-up's tests to the board"
        >
          Start follow-up: {next.title}
        </button>
      ) : (
        <p className={uiClasses.okText}>All follow-ups started.</p>
      )}
    </div>
  );
}

export function Rubric({ score }: { score: RubricScore }) {
  return (
    <details
      open
      data-testid="rubric"
      className="rounded border border-slate-200 p-2 dark:border-slate-800"
    >
      <summary className="cursor-pointer font-medium">
        Rubric: {score.total}/100
        {!score.tested && <span className="font-normal text-slate-500"> (tests not run yet)</span>}
        {score.stale && (
          <span className="font-normal text-amber-600"> (code changed since the last run)</span>
        )}
      </summary>
      <ul className="mt-1 space-y-1">
        {score.items.map((i) => (
          <li
            key={i.id}
            data-testid="rubric-item"
            data-id={i.id}
            data-status={i.status}
            className="flex gap-2"
          >
            <span className={`w-3 font-bold ${STATUS_COLOR[i.status]}`} aria-label={i.status}>
              {STATUS_ICON[i.status]}
            </span>
            <div className="min-w-0 flex-1">
              <div>{i.label}</div>
              <div className="text-slate-500">{i.detail}</div>
            </div>
            <span className="shrink-0 tabular-nums text-slate-600 dark:text-slate-300">
              {i.points}/{i.weight}
            </span>
          </li>
        ))}
      </ul>
    </details>
  );
}

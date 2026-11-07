/** Refactor mode panel: the goal, keep-green + goal tests, live design checks, hints. */
import { uiClasses } from '@repo/platform/ui';
import type { ModeAction } from '@repo/platform';
import type { RefactorState } from '../controllers/refactor';
import { Done, Section, TestSummary } from './common';
import { Hints } from './DebugPanel';

export function RefactorPanel({
  state,
  act,
  running,
  runMessage,
}: {
  state: RefactorState;
  act(a: ModeAction): void;
  running: boolean;
  runMessage?: string | undefined;
}) {
  const ex = state.exercise;
  if (!ex || !state.pattern)
    return <p className="text-xs text-slate-500">This exercise is no longer in the registry.</p>;
  const keep = state.run.total - state.run.hiddenTotal;
  const keepPassed = state.run.passed - state.run.hiddenPassed;
  return (
    <div data-testid="refactor-panel" className="flex flex-col gap-3 text-xs">
      <div>
        <h2 className="text-sm font-semibold">{ex.title}</h2>
        <p className="text-slate-500">Refactor · {state.pattern.name}</p>
      </div>
      {state.solved && <Done>Refactored! Score {state.score}/100.</Done>}
      <Section title="Goal">
        <p>{ex.prompt}</p>
      </Section>
      <Section title="Tests">
        <button
          type="button"
          className={uiClasses.primary}
          disabled={running}
          onClick={() => act({ type: 'run' })}
        >
          {running ? 'Running…' : 'Run the checks'}
        </button>
        {runMessage && <p className="text-slate-500">{runMessage}</p>}
        {state.run.state !== 'none' && state.run.state !== 'compile-error' && (
          <p className="text-slate-500">
            Keep-green {keepPassed}/{keep} · goal {state.run.hiddenPassed}/{state.run.hiddenTotal}
          </p>
        )}
        <TestSummary {...state.run} />
      </Section>
      <Section title="Design checks">
        <ul data-testid="design-checks" className="flex flex-col gap-1">
          {state.checks.map((c) => (
            <li key={c.check} data-ok={c.ok} className="flex gap-1.5">
              <span
                className={
                  c.ok
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-slate-500 dark:text-slate-400'
                }
                aria-label={c.ok ? 'passes' : 'not yet'}
              >
                {c.ok ? '✓' : '○'}
              </span>
              <span>
                <span className="font-medium">{c.label}</span>
                <span className="block text-slate-500">{c.detail}</span>
              </span>
            </li>
          ))}
        </ul>
      </Section>
      <Hints hints={ex.hints} shown={state.hintsShown} act={act} />
    </div>
  );
}

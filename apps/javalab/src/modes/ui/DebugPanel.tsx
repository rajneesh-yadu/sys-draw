/** Debug mode panel: the symptom, the item's tests, hints, and the explanation once fixed. */
import { uiClasses } from '@repo/platform/ui';
import type { ModeAction } from '@repo/platform';
import type { DebugState } from '../controllers/debug';
import { Done, Section, TestSummary } from './common';

export function DebugPanel({
  state,
  act,
  running,
  runMessage,
}: {
  state: DebugState;
  act(a: ModeAction): void;
  running: boolean;
  runMessage?: string | undefined;
}) {
  const item = state.item;
  if (!item)
    return <p className="text-xs text-slate-500">This debug item is no longer in the registry.</p>;
  return (
    <div data-testid="debug-panel" className="flex flex-col gap-3 text-xs">
      <div>
        <h2 className="text-sm font-semibold">{item.title}</h2>
        <p className="text-slate-500">
          Debug · level {item.level} · {item.bug.replace(/-/g, ' ')}
        </p>
      </div>
      {state.solved && <Done>Fixed! Score {state.score}/100.</Done>}
      <Section title="Symptom">
        <p className="rounded bg-red-50 p-2 text-red-900 dark:bg-red-950 dark:text-red-100">
          {item.symptom}
        </p>
      </Section>
      <Section title="Tests">
        <button
          type="button"
          className={uiClasses.primary}
          disabled={running}
          onClick={() => act({ type: 'run' })}
        >
          {running ? 'Running…' : 'Run the tests'}
        </button>
        {runMessage && <p className="text-slate-500">{runMessage}</p>}
        <TestSummary {...state.run} />
      </Section>
      <Hints hints={item.hints} shown={state.hintsShown} act={act} />
      {state.solved && (
        <Section title="Why it broke">
          <p>{item.explanation}</p>
        </Section>
      )}
    </div>
  );
}

export function Hints({
  hints,
  shown,
  act,
}: {
  hints: readonly string[];
  shown: number;
  act(a: ModeAction): void;
}) {
  return (
    <Section title="Hints">
      {hints.slice(0, shown).map((h) => (
        <p key={h} className="rounded bg-amber-50 p-2 dark:bg-amber-950">
          💡 {h}
        </p>
      ))}
      {shown < hints.length && (
        <button type="button" className={uiClasses.button} onClick={() => act({ type: 'hint' })}>
          Hint ({hints.length - shown} left, −20 points)
        </button>
      )}
    </Section>
  );
}

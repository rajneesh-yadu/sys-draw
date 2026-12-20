/**
 * Run bar above the code and diagram (J10): Run (output only), Trace (step through it), Test
 * (JUnit), Cancel, the main class when there are several, and one line of status. When the
 * runner is offline it says how to start it; nothing else in JavaLab needs it.
 */
import { useEffect, useState } from 'react';
import { useStore } from 'zustand';
import { RUNNER_START_COMMAND, splitTestFiles } from '@/runner-client';
import type { DrawerTab } from '../prefs';
import {
  activeBoard,
  isBusy,
  useBoardRun,
  useRunnerServices,
  useStartRun,
  useWorkspace,
} from '../workspace';

const BUTTON =
  'rounded-md border px-2.5 py-1 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-[var(--accent)] transition-[background-color,border-color,color] duration-150 cursor-pointer';

function Elapsed({ since }: { since: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, []);
  return <span className="tabular-nums">{Math.max(0, (now - since) / 1000).toFixed(1)} s</span>;
}

export function RunBar({ onResult }: { onResult: (tab: DrawerTab) => void }) {
  const board = useWorkspace(activeBoard);
  const services = useRunnerServices();
  const run = useBoardRun(board.id);
  const mainChoice = useStore(services.runs, (s) => s.mainChoice[board.id]);
  const start = useStartRun(onResult);
  const busy = isBusy(run);
  const hasTests = splitTestFiles(board.files).tests.length > 0;
  const mains = run?.mainClasses ?? [];
  const tone =
    run?.phase === 'compile-error' || run?.phase === 'failed'
      ? 'text-[var(--status-danger)]'
      : run?.phase === 'offline'
        ? 'text-[var(--status-warn)]'
        : 'text-[var(--text-muted)]';

  return (
    <div
      data-testid="run-bar"
      className="flex shrink-0 items-center gap-1.5 border-b border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-1.5"
    >
      <button
        type="button"
        disabled={busy}
        onClick={() => start(board.id, 'run')}
        title="Run main and show the output (Console · Ctrl/⌘+Enter)"
        className={`${BUTTON} border-[var(--accent)] bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)]`}
      >
        ▶ Run
      </button>
      <button
        type="button"
        disabled={busy}
        onClick={() => start(board.id, 'trace')}
        title="Run main and record every step to replay it (Memory · Ctrl/⌘+Shift+Enter)"
        className="inline-flex h-7 items-center rounded-md px-2.5 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)] disabled:cursor-not-allowed disabled:opacity-40 transition-[background-color,color] duration-150 cursor-pointer"
      >
        Trace
      </button>
      <button
        type="button"
        disabled={busy || !hasTests}
        onClick={() => start(board.id, 'test')}
        title={
          hasTests
            ? 'Run the JUnit 5 tests on this board (Ctrl/⌘+Alt+Enter)'
            : 'Add a JUnit test (a file ending in Test.java)'
        }
        className="inline-flex h-7 items-center rounded-md px-2.5 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)] disabled:cursor-not-allowed disabled:opacity-40 transition-[background-color,color] duration-150 cursor-pointer"
      >
        Test
      </button>
      {busy && (
        <button
          type="button"
          onClick={() => services.runs.getState().cancel(board.id, Date.now())}
          className={`${BUTTON} border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] text-[var(--status-danger)]`}
        >
          Cancel
        </button>
      )}
      {mains.length > 1 && (
        <label className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
          main
          <select
            aria-label="Main class"
            value={
              mainChoice && mains.includes(mainChoice) ? mainChoice : (run?.mainClass ?? mains[0])
            }
            disabled={busy}
            onChange={(e) => services.runs.getState().chooseMain(board.id, e.target.value)}
            className="rounded-md border border-[var(--border-strong)] bg-[var(--bg-page)] px-1.5 py-0.5 text-xs text-[var(--text-primary)]"
          >
            {mains.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </label>
      )}
      <p
        aria-live="polite"
        data-testid="run-status"
        data-phase={run?.phase ?? 'idle'}
        className={`min-w-0 flex-1 truncate text-xs ${tone}`}
        title={run?.message}
      >
        {run?.phase === 'offline' ? (
          <>
            Runner offline — start it with <code className="font-mono">{RUNNER_START_COMMAND}</code>{' '}
            (JDK 21 + Maven), then press Run again. Lessons and recorded traces still work.{' '}
            <button
              type="button"
              className="underline"
              onClick={() => void services.monitor.check()}
            >
              Check again
            </button>
          </>
        ) : (
          <>
            {run?.message}
            {busy && run && (
              <>
                {' '}
                <Elapsed since={run.startedAt} />
              </>
            )}
            {run?.phase === 'compile-error' && run.compile?.global.length
              ? ` — ${run.compile.global.join('; ')}`
              : ''}
          </>
        )}
      </p>
    </div>
  );
}

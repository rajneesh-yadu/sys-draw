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
  'rounded border px-2 py-0.5 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-40';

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
      ? 'text-red-700 dark:text-red-400'
      : run?.phase === 'offline'
        ? 'text-amber-700 dark:text-amber-400'
        : 'text-slate-500';

  return (
    <div
      data-testid="run-bar"
      className="flex shrink-0 items-center gap-2 border-b border-slate-200 px-2 py-1 dark:border-slate-800"
    >
      <button
        type="button"
        disabled={busy}
        onClick={() => start(board.id, 'run')}
        title="Run main and show the output (Console)"
        className={`${BUTTON} border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700`}
      >
        ▶ Run
      </button>
      <button
        type="button"
        disabled={busy}
        onClick={() => start(board.id, 'trace')}
        title="Run main and record every step to replay it (Memory)"
        className={`${BUTTON} border-slate-300 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800`}
      >
        Trace
      </button>
      <button
        type="button"
        disabled={busy || !hasTests}
        onClick={() => start(board.id, 'test')}
        title={
          hasTests
            ? 'Run the JUnit 5 tests on this board'
            : 'Add a JUnit test (a file ending in Test.java)'
        }
        className={`${BUTTON} border-slate-300 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800`}
      >
        Test
      </button>
      {busy && (
        <button
          type="button"
          onClick={() => services.runs.getState().cancel(board.id, Date.now())}
          className={`${BUTTON} border-red-300 text-red-700 hover:bg-red-50 dark:border-red-800 dark:text-red-400 dark:hover:bg-red-950`}
        >
          Cancel
        </button>
      )}
      {mains.length > 1 && (
        <label className="flex items-center gap-1 text-xs text-slate-500">
          main
          <select
            aria-label="Main class"
            value={
              mainChoice && mains.includes(mainChoice) ? mainChoice : (run?.mainClass ?? mains[0])
            }
            disabled={busy}
            onChange={(e) => services.runs.getState().chooseMain(board.id, e.target.value)}
            className="rounded border border-slate-300 bg-transparent px-1 text-xs dark:border-slate-700"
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

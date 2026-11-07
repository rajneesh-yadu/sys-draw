/**
 * Tests panel: JUnit results, visible tests first, with the failure message and (when the result
 * names its test method) a "Trace" button that replays that one test in the player.
 */
import type { TestResult } from '@/core';
import { testRef, type TestRow } from './test-ref';

const ICON: Record<TestResult['status'], string> = { pass: '✓', fail: '✗', error: '!' };
const COLOR: Record<TestResult['status'], string> = {
  pass: 'text-emerald-600 dark:text-emerald-400',
  fail: 'text-red-600 dark:text-red-400',
  error: 'text-amber-600 dark:text-amber-400',
};

export function TestsView({
  results,
  onTrace,
  busy = false,
}: {
  results: readonly TestRow[];
  onTrace?: ((ref: string) => void) | undefined;
  busy?: boolean;
}) {
  const passed = results.filter((r) => r.status === 'pass').length;
  return (
    <div data-testid="tests-view" className="text-[11px]">
      <p data-testid="tests-summary" className="mb-1 text-slate-500">
        {passed}/{results.length} passed
        {results.some((r) => r.hidden) && ' (including hidden tests)'}
      </p>
      <ul className="space-y-0.5">
        {results.map((r) => {
          const ref = testRef(r);
          return (
            <li key={r.name} data-testid="test-row" data-status={r.status} className="flex gap-2">
              <span className={`w-3 shrink-0 font-bold ${COLOR[r.status]}`} aria-label={r.status}>
                {ICON[r.status]}
              </span>
              <div className="min-w-0 flex-1">
                <span className="font-mono text-slate-800 dark:text-slate-100">{r.name}</span>
                {r.hidden && (
                  <span className="ml-1 rounded bg-slate-200 px-1 text-[10px] dark:bg-slate-800">
                    hidden
                  </span>
                )}
                <span className="ml-2 text-slate-500 dark:text-slate-400">
                  {r.durationMs.toFixed(0)} ms
                </span>
                {r.message && (
                  <pre className="mt-0.5 whitespace-pre-wrap text-red-700 dark:text-red-400">
                    {r.message}
                  </pre>
                )}
              </div>
              {onTrace && ref && r.status !== 'pass' && !r.hidden && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onTrace(ref)}
                  title="Replay this test step by step"
                  className="h-fit shrink-0 rounded border border-slate-300 px-1.5 text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  Trace
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

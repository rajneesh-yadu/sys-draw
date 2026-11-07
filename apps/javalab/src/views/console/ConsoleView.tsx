/** Console: the program's output up to the current step; stderr and the outcome once it ends. */
import type { Trace } from '@/core';
import type { ExecState } from '@/trace';

const OUTCOME: Record<Trace['outcome'], string> = {
  ok: 'Program finished',
  exception: 'Program ended with an exception',
  timeout: 'Stopped: time limit reached',
  'step-limit': 'Stopped: step limit reached',
  'compile-error': 'Did not compile',
};

export function ConsoleView({ trace, exec }: { trace: Trace; exec: ExecState }) {
  const finished = exec.index === trace.steps.length - 1;
  return (
    <div data-testid="console-view" className="font-mono text-[11px]">
      {exec.stdout === '' && !finished && (
        <p className="text-slate-500 dark:text-slate-400">No output yet.</p>
      )}
      <pre
        data-testid="console-stdout"
        className="whitespace-pre-wrap text-slate-800 dark:text-slate-100"
      >
        {exec.stdout}
      </pre>
      {finished && trace.stderr !== '' && (
        <pre
          data-testid="console-stderr"
          className="whitespace-pre-wrap text-red-700 dark:text-red-400"
        >
          {trace.stderr}
        </pre>
      )}
      {finished && (
        <p
          data-testid="console-outcome"
          className={`mt-1 font-sans ${trace.outcome === 'ok' ? 'text-slate-500' : 'text-red-700 dark:text-red-400'}`}
        >
          {OUTCOME[trace.outcome]}
          {trace.error &&
            `: ${trace.error.type}${trace.error.message ? ` — ${trace.error.message}` : ''}`}
        </p>
      )}
    </div>
  );
}

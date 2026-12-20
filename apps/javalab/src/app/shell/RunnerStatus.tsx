/** The header's runner indicator: green online, amber checking, calm browser mode when offline. */
import { RUNNER_START_COMMAND } from '@/runner-client';
import { useRunnerServices, useRunnerStatus } from '../workspace';

export function RunnerStatusDot() {
  const { monitor } = useRunnerServices();
  const status = useRunnerStatus(monitor);
  const title =
    status.state === 'online' && status.health
      ? `Local Java runner ${status.health.version} on JDK ${status.health.jdk}. Run, Trace and Test use it.`
      : status.state === 'checking'
        ? 'Checking for optional local Java runner…'
        : `Browser mode — UML diagrams, patterns, quizzes and recorded traces work in your browser. Optional local Java runner: ${RUNNER_START_COMMAND}. Click to check again.`;
  const dot =
    status.state === 'online'
      ? 'bg-emerald-500'
      : status.state === 'checking'
        ? 'animate-pulse bg-amber-400'
        : 'bg-sky-500';
  const label =
    status.state === 'online'
      ? 'Runner'
      : status.state === 'checking'
        ? 'Runner…'
        : 'Browser mode';
  return (
    <button
      type="button"
      data-testid="runner-status"
      data-state={status.state}
      className="flex items-center gap-1 rounded px-1.5 py-0.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
      title={title}
      aria-label={`Runner ${status.state}`}
      onClick={() => void monitor.check()}
    >
      <span className={`inline-block h-2 w-2 rounded-full ${dot}`} aria-hidden />
      {label}
    </button>
  );
}

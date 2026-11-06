/** The header's runner dot: green online, grey offline, pulsing while checking. */
import { RUNNER_START_COMMAND } from '@/runner-client';
import { useRunnerServices, useRunnerStatus } from '../workspace';

export function RunnerStatusDot() {
  const { monitor } = useRunnerServices();
  const status = useRunnerStatus(monitor);
  const title =
    status.state === 'online' && status.health
      ? `Java runner ${status.health.version} on JDK ${status.health.jdk}. Run, Trace and Test use it.`
      : status.state === 'checking'
        ? 'Looking for the local Java runner…'
        : `Java runner offline — start it with: ${RUNNER_START_COMMAND}. Lessons and recorded traces work without it. Click to check again.`;
  const dot =
    status.state === 'online'
      ? 'bg-emerald-500'
      : status.state === 'checking'
        ? 'animate-pulse bg-amber-400'
        : 'bg-slate-400';
  return (
    <button
      type="button"
      data-testid="runner-status"
      data-state={status.state}
      className="flex items-center gap-1 rounded px-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
      title={title}
      aria-label={`Runner ${status.state}`}
      onClick={() => void monitor.check()}
    >
      <span className={`inline-block h-2 w-2 rounded-full ${dot}`} aria-hidden />
      Runner
    </button>
  );
}

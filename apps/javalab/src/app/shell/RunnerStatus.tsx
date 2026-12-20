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
      ? 'bg-[var(--status-ok)]'
      : status.state === 'checking'
        ? 'animate-pulse bg-[var(--status-warn)]'
        : 'bg-[var(--accent)]';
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
      className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] transition-[border-color,color] duration-150 cursor-pointer"
      title={title}
      aria-label={`Runner ${status.state}`}
      onClick={() => void monitor.check()}
    >
      <span className={`inline-block h-2 w-2 rounded-full ${dot}`} aria-hidden />
      {label}
    </button>
  );
}

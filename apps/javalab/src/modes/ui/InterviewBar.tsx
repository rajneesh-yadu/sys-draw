/** Interview mode: the clock, the next follow-up, and Finish. Shown above the problem panel. */
import { uiClasses } from '@repo/platform/ui';
import type { ModeAction } from '@repo/platform';
import type { InterviewState } from '../controllers/interview';
import { formatClock } from '../interview';

export function InterviewBar({
  state,
  act,
  followUpTitle,
}: {
  state: InterviewState;
  act(a: ModeAction): void;
  /** Title of a follow-up by id. */
  followUpTitle(id: string): string;
}) {
  const c = state.clock;
  if (!state.started || !c) {
    return <p className="text-xs text-slate-500">Starting the interview clock…</p>;
  }
  const low = c.remainingMs < 5 * 60_000;
  return (
    <div
      data-testid="interview-bar"
      data-finished={state.finished}
      className="mb-3 flex flex-col gap-1.5 rounded border border-slate-200 p-2 text-xs dark:border-slate-800"
    >
      <div className="flex items-center gap-2">
        <span className="font-semibold">Interview</span>
        <span
          data-testid="interview-clock"
          className={`ml-auto font-mono text-sm ${low && !state.finished ? 'text-red-600 dark:text-red-400' : ''}`}
          aria-label="Time left"
        >
          {formatClock(c.remainingMs)}
        </span>
      </div>
      {state.finished ? (
        <p role="status" data-testid="interview-result" className="font-medium">
          Finished · rubric score {state.score ?? 0}/100. Hints and the reference solutions are now
          open.
        </p>
      ) : (
        <>
          <p className="text-slate-500">
            No hints.{' '}
            {c.next
              ? `Next follow-up (${followUpTitle(c.next.id)}) in ${formatClock(c.next.inMs)}.`
              : 'No more follow-ups.'}
          </p>
          <button
            type="button"
            className={uiClasses.button}
            onClick={() => act({ type: 'finish' })}
          >
            Finish the interview
          </button>
        </>
      )}
    </div>
  );
}

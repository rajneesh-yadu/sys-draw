/**
 * Trace player controls: step back / into / over / out, continue to a breakpoint (and back),
 * play at a speed, and a timeline scrubber. Shows the current step, its event and narration.
 */
import type { ReactNode } from 'react';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  ChevronLeft,
  Pause,
  Play,
  Redo2,
  SkipBack,
  SkipForward,
  X,
} from 'lucide-react';
import { PLAYER_SPEEDS, type PlayerSpeed, type TracePlayer } from '@/trace';
import { usePlayer } from './use-player';

const EVENT_LABEL: Record<string, string> = {
  line: 'line',
  call: 'call',
  return: 'return',
  exception: 'exception',
  'thread-start': 'thread start',
  'thread-end': 'thread end',
  'lock-acquire': 'lock acquired',
  'lock-wait': 'waiting for lock',
  'lock-release': 'lock released',
  gc: 'gc',
};

export function PlayerBar({
  player,
  stale = false,
  onClose,
}: {
  player: TracePlayer;
  /** The board's code changed since the trace was recorded. */
  stale?: boolean;
  onClose?: () => void;
}) {
  const snap = usePlayer(player)!;
  const { exec, index, count, playing } = snap;
  const step = exec.step;
  const atStart = index === 0;
  const atEnd = index === count - 1;
  const method = exec.stacks.get(step.threadId)?.[0]?.method;

  return (
    <div
      data-testid="player-bar"
      className="flex flex-col gap-1 border-b border-slate-200 px-2 py-1 dark:border-slate-800"
    >
      <div className="flex items-center gap-1 text-xs">
        <Btn
          label="Back to previous breakpoint"
          disabled={atStart}
          onClick={() => player.reverseContinue()}
        >
          <SkipBack size={14} />
        </Btn>
        <Btn label="Step back" disabled={atStart} onClick={() => player.stepBack()}>
          <ChevronLeft size={14} />
        </Btn>
        <Btn label={playing ? 'Pause' : 'Play'} onClick={() => player.toggle()}>
          {playing ? <Pause size={14} /> : <Play size={14} />}
        </Btn>
        <Btn label="Step over" disabled={atEnd} onClick={() => player.stepOver()}>
          <Redo2 size={14} />
        </Btn>
        <Btn label="Step into" disabled={atEnd} onClick={() => player.stepInto()}>
          <ArrowDownToLine size={14} />
        </Btn>
        <Btn label="Step out" disabled={atEnd} onClick={() => player.stepOut()}>
          <ArrowUpFromLine size={14} />
        </Btn>
        <Btn label="Continue to next breakpoint" disabled={atEnd} onClick={() => player.continue()}>
          <SkipForward size={14} />
        </Btn>
        <input
          type="range"
          aria-label="Timeline"
          min={0}
          max={count - 1}
          value={index}
          onChange={(e) => player.seek(Number(e.target.value))}
          className="mx-2 min-w-24 flex-1 accent-indigo-500"
        />
        <span data-testid="player-position" className="tabular-nums text-slate-500">
          Step {index} / {count - 1}
        </span>
        <label className="ml-2 flex items-center gap-1 text-slate-500">
          Speed
          <select
            aria-label="Speed"
            value={snap.speed}
            onChange={(e) => player.setSpeed(Number(e.target.value) as PlayerSpeed)}
            className="rounded border border-slate-200 bg-transparent px-1 dark:border-slate-700"
          >
            {PLAYER_SPEEDS.map((s) => (
              <option key={s} value={s}>
                {s}/s
              </option>
            ))}
          </select>
        </label>
        {onClose && (
          <Btn label="Close trace" onClick={onClose}>
            <X size={14} />
          </Btn>
        )}
      </div>
      <div className="flex items-baseline gap-2 text-[11px] text-slate-500">
        <span data-testid="player-event" className="font-mono">
          {EVENT_LABEL[step.event] ?? step.event}
          {method !== undefined && ` · ${method}`} · {step.file}:{step.line}
        </span>
        {snap.stoppedAt === 'breakpoint' && (
          <span className="text-red-600">Stopped at a breakpoint</span>
        )}
        {step.note && (
          <span data-testid="player-note" className="text-slate-700 dark:text-slate-300">
            {step.note}
          </span>
        )}
        {stale && (
          <span role="status" className="ml-auto text-amber-700 dark:text-amber-400">
            The code changed since this trace was recorded: highlighted lines may be off.
          </span>
        )}
      </div>
    </div>
  );
}

function Btn({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="rounded p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-30 dark:text-slate-300 dark:hover:bg-slate-800"
    >
      {children}
    </button>
  );
}

/**
 * Threads view (J13): one lane per thread over the whole trace, coloured by state, with the steps
 * each thread ran, lock acquire / wait / release markers, a deadlock highlighted in red, and at
 * the current step a "who holds what" table and the wait-for graph. Click a lane or a marker to
 * jump the player there. Step numbers count from 0, like the player bar.
 */
import { memo, useCallback, useEffect, useMemo, useRef, type MouseEvent } from 'react';
import type { Trace } from '@/core';
import { prepareTrace, stateAt, type ExecState } from '@/trace';
import {
  deadlockAt,
  describeDeadlock,
  lockLabel,
  thinMarkers,
  thinRuns,
  threadsAt,
  threadsTimeline,
  type LockMarker,
  type ThreadLane,
  type ThreadsAt,
  type ThreadStateName,
  type WaitEdge,
} from './model';
import { STATE_COLORS } from './colors';

const LANE_H = 26;
const STEP_W = 8;
const MIN_W = 480;
const MAX_W = 2400;
const AXIS_H = 16;
const RED = '#dc2626';

const STATE_HELP: Record<ThreadStateName, string> = {
  NEW: 'created, not started',
  RUNNABLE: 'running or ready to run',
  BLOCKED: 'waiting to enter a synchronized block',
  WAITING: 'in wait() or join()',
  TIMED_WAITING: 'sleep() or a timed wait',
  TERMINATED: 'finished',
};

const MARKER_VERB: Record<LockMarker['kind'], string> = {
  acquire: 'acquires',
  wait: 'waits for',
  release: 'releases',
};

export interface ThreadsViewProps {
  trace: Trace;
  exec: ExecState;
  onSeek?: (step: number) => void;
}

export function ThreadsView({ trace, exec, onSeek }: ThreadsViewProps) {
  const timeline = useMemo(() => threadsTimeline(trace), [trace]);
  const now = useMemo(() => threadsAt(exec), [exec]);
  const index = exec.index;
  const names = useMemo(() => new Map(timeline.lanes.map((l) => [l.id, l.name])), [timeline.lanes]);
  // Monitors not on the heap yet (or any more) are named from the last step's heap.
  const endHeap = useMemo(
    () =>
      trace.steps.length > 0 ? stateAt(prepareTrace(trace), trace.steps.length - 1).heap : null,
    [trace],
  );
  const label = (lock: string) =>
    lockLabel(exec.heap.has(lock) || !endHeap ? exec.heap : endHeap, lock);
  // The lanes do not change from step to step: they are drawn once per trace (J21 perf pass),
  // with lock names from the last step's heap and a stable seek callback.
  const seekRef = useRef(onSeek);
  useEffect(() => {
    seekRef.current = onSeek;
  });
  const hasSeek = onSeek !== undefined;
  const stableSeek = useCallback((i: number) => seekRef.current?.(i), []);
  const laneLabel = useCallback((lock: string) => lockLabel(endHeap ?? new Map(), lock), [endHeap]);
  const dl = deadlockAt(timeline, index);
  const upcoming = dl ? undefined : timeline.deadlocks.find((d) => d.from > index);

  if (timeline.lanes.length === 0) {
    return (
      <p data-testid="threads-view" className="text-slate-500">
        No threads in this trace.
      </p>
    );
  }

  const n = Math.max(1, timeline.steps);
  const width = Math.max(MIN_W, Math.min(MAX_W, n * STEP_W));
  const x = (i: number) => (i * width) / n;
  const height = AXIS_H + timeline.lanes.length * LANE_H + 4;

  const seekAtX = (e: MouseEvent<SVGSVGElement>) => {
    if (!onSeek) return;
    const r = e.currentTarget.getBoundingClientRect();
    if (r.width <= 0) return;
    const i = Math.floor(((e.clientX - r.left) / r.width) * n);
    onSeek(Math.max(0, Math.min(n - 1, i)));
  };

  const ticks: number[] = [];
  const every = Math.max(1, Math.ceil(n / 10 / 10) * 10);
  for (let i = 0; i < n; i += every) ticks.push(i);

  return (
    <div data-testid="threads-view" className="text-[11px] text-slate-700 dark:text-slate-200">
      {dl ? (
        <div
          role="alert"
          data-testid="deadlock-banner"
          className="mb-2 rounded border border-red-300 bg-red-50 px-2 py-1 text-red-800 dark:border-red-800 dark:bg-red-950 dark:text-red-200"
        >
          <strong>Deadlock</strong> (since step {dl.from}
          {dl.from !== index && onSeek && (
            <>
              ,{' '}
              <button type="button" className="underline" onClick={() => onSeek(dl.from)}>
                go there
              </button>
            </>
          )}
          ): {describeDeadlock(dl, names, label)}
          {dl.to === timeline.steps - 1 && trace.outcome === 'timeout' && (
            <> The runner stopped the program when its time limit ran out.</>
          )}
        </div>
      ) : upcoming ? (
        <p data-testid="deadlock-ahead" className="mb-2 text-red-700 dark:text-red-300">
          A deadlock forms at step {upcoming.from}.{' '}
          {onSeek && (
            <button type="button" className="underline" onClick={() => onSeek(upcoming.from)}>
              Jump there
            </button>
          )}
        </p>
      ) : null}

      <Legend />

      <div className="flex">
        <div className="shrink-0 pr-2" style={{ paddingTop: AXIS_H }}>
          {timeline.lanes.map((l) => {
            const red = now.graph.deadlocked.has(l.id);
            const state = now.threads.find((t) => t.id === l.id)?.state;
            return (
              <div
                key={l.id}
                className={`flex items-center gap-1 truncate ${red ? 'font-semibold text-red-700 dark:text-red-300' : ''}`}
                style={{ height: LANE_H, maxWidth: 170 }}
                title={l.name}
              >
                {exec.step.threadId === l.id && <span aria-label="runs this step">▶</span>}
                <span className="truncate">{l.name}</span>
                {state && (
                  <span className="text-[10px] text-slate-500 dark:text-slate-400">{state}</span>
                )}
              </div>
            );
          })}
        </div>
        <div className="min-w-0 flex-1 overflow-x-auto">
          <svg
            width={width}
            height={height}
            role="img"
            aria-label="Thread lanes"
            data-testid="thread-lanes"
            onClick={seekAtX}
            className="cursor-pointer"
          >
            {ticks.map((i) => (
              <g key={i}>
                <line x1={x(i)} x2={x(i)} y1={AXIS_H - 3} y2={height} stroke="#e2e8f0" />
                <text x={x(i) + 2} y={10} fontSize={9} fill="#94a3b8">
                  {i}
                </text>
              </g>
            ))}
            <Lanes
              timeline={timeline}
              width={width}
              label={laneLabel}
              onSeek={hasSeek ? stableSeek : undefined}
            />
            <line
              data-testid="threads-current"
              x1={x(index) + x(1) / 2}
              x2={x(index) + x(1) / 2}
              y1={AXIS_H - 4}
              y2={height}
              stroke="#0f172a"
              strokeWidth={1.5}
              className="dark:stroke-slate-100"
            />
          </svg>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-start gap-4">
        <ThreadTable now={now} label={label} />
        <LockTable now={now} names={names} />
        {now.graph.edges.length > 0 && <WaitGraph now={now} names={names} label={label} />}
      </div>
    </div>
  );
}

const laneY = (k: number) => AXIS_H + k * LANE_H;

/** A marker is 8 px wide: keep at most one of each kind per this many pixels. */
const MARKER_PX = 6;

/** Every lane: memoised, so a step only redraws the current-step line and the tables. */
const Lanes = memo(function Lanes({
  timeline,
  width,
  label,
  onSeek,
}: {
  timeline: ReturnType<typeof threadsTimeline>;
  width: number;
  label: (lock: string) => string;
  onSeek?: ((step: number) => void) | undefined;
}) {
  const n = Math.max(1, timeline.steps);
  const x = (i: number) => (i * width) / n;
  const gap = n / width;
  return (
    <>
      {timeline.lanes.map((l, k) => (
        <Lane
          key={l.id}
          lane={{ ...l, ran: thinRuns(l.ran, gap) }}
          y={laneY(k)}
          x={x}
          deadlocks={timeline.deadlocks.filter((d) => d.threads.includes(l.id))}
          markers={thinMarkers(
            timeline.markers.filter((m) => m.threadId === l.id),
            gap * MARKER_PX,
          )}
          label={label}
          onSeek={onSeek}
        />
      ))}
    </>
  );
});

function Legend() {
  const states: ThreadStateName[] = ['RUNNABLE', 'BLOCKED', 'WAITING', 'TIMED_WAITING'];
  return (
    <div className="mb-1 flex flex-wrap items-center gap-3 text-[10px] text-slate-500">
      {states.map((s) => (
        <span key={s} className="flex items-center gap-1" title={STATE_HELP[s]}>
          <span
            className="inline-block h-2 w-3 rounded-sm"
            style={{ background: STATE_COLORS[s] }}
          />
          {s}
        </span>
      ))}
      <span className="flex items-center gap-1">
        <span className="inline-block h-1 w-3 bg-slate-700 dark:bg-slate-200" /> ran this step
      </span>
      <span>▼ acquire · ◆ wait · △ release</span>
      <span className="flex items-center gap-1 text-red-600">
        <span className="inline-block h-2 w-3 rounded-sm border border-red-600" /> deadlock
      </span>
    </div>
  );
}

function Lane({
  lane,
  y,
  x,
  deadlocks,
  markers,
  label,
  onSeek,
}: {
  lane: ThreadLane;
  y: number;
  x: (i: number) => number;
  deadlocks: { from: number; to: number }[];
  markers: LockMarker[];
  label: (lock: string) => string;
  onSeek?: ((step: number) => void) | undefined;
}) {
  const barY = y + 9;
  return (
    <g data-testid={`lane-${lane.id}`} aria-label={`Lane ${lane.name}`}>
      {lane.runs.map((r) =>
        r.state === 'TERMINATED' ? (
          <line
            key={r.from}
            x1={x(r.from)}
            x2={x(r.to + 1)}
            y1={barY + 5}
            y2={barY + 5}
            stroke={STATE_COLORS.TERMINATED}
            data-testid="run"
            data-state={r.state}
          />
        ) : (
          <rect
            key={r.from}
            x={x(r.from)}
            y={barY}
            width={Math.max(1, x(r.to + 1) - x(r.from))}
            height={10}
            fill={STATE_COLORS[r.state]}
            data-testid="run"
            data-state={r.state}
          >
            <title>
              {`${lane.name}: ${r.state} (${STATE_HELP[r.state]}), steps ${r.from}–${r.to}`}
            </title>
          </rect>
        ),
      )}
      {lane.ran.map((r) => (
        <rect
          key={`ran${r.from}`}
          x={x(r.from)}
          y={barY + 11}
          width={Math.max(1, x(r.to + 1) - x(r.from))}
          height={3}
          className="fill-slate-700 dark:fill-slate-200"
        />
      ))}
      {deadlocks.map((d) => (
        <rect
          key={`dl${d.from}`}
          data-testid={`deadlock-${lane.id}`}
          x={x(d.from)}
          y={barY - 3}
          width={Math.max(2, x(d.to + 1) - x(d.from))}
          height={16}
          fill={RED}
          fillOpacity={0.15}
          stroke={RED}
          strokeWidth={1.5}
          rx={2}
        >
          <title>{`${lane.name} is deadlocked from step ${d.from}`}</title>
        </rect>
      ))}
      {markers.map((m) => (
        <Marker
          key={`${m.step}${m.kind}`}
          m={m}
          cx={(x(m.step) + x(m.step + 1)) / 2}
          y={y}
          lane={lane}
          label={label}
          onSeek={onSeek}
        />
      ))}
    </g>
  );
}

function Marker({
  m,
  cx,
  y,
  lane,
  label,
  onSeek,
}: {
  m: LockMarker;
  cx: number;
  y: number;
  lane: ThreadLane;
  label: (lock: string) => string;
  onSeek?: ((step: number) => void) | undefined;
}) {
  const top = y + 1;
  const shape =
    m.kind === 'acquire' ? (
      <path
        d={`M${cx - 4},${top} L${cx + 4},${top} L${cx},${top + 6} Z`}
        fill="#0f172a"
        className="dark:fill-slate-100"
      />
    ) : m.kind === 'release' ? (
      <path
        d={`M${cx - 4},${top + 6} L${cx + 4},${top + 6} L${cx},${top} Z`}
        fill="white"
        stroke="#475569"
      />
    ) : (
      <path
        d={`M${cx},${top - 1} L${cx + 4},${top + 3} L${cx},${top + 7} L${cx - 4},${top + 3} Z`}
        fill={RED}
      />
    );
  return (
    <g
      data-testid="lock-marker"
      data-kind={m.kind}
      data-step={m.step}
      role="button"
      tabIndex={0}
      aria-label={`Step ${m.step}: ${lane.name} ${MARKER_VERB[m.kind]} ${label(m.lock)}`}
      onClick={(e) => {
        e.stopPropagation();
        onSeek?.(m.step);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSeek?.(m.step);
        }
      }}
      className="cursor-pointer"
    >
      <title>{`Step ${m.step}: ${lane.name} ${MARKER_VERB[m.kind]} ${label(m.lock)}`}</title>
      {shape}
    </g>
  );
}

const th = 'border-b border-slate-200 px-2 py-0.5 text-left font-medium dark:border-slate-700';
const td = 'border-b border-slate-100 px-2 py-0.5 align-top dark:border-slate-800';

function ThreadTable({ now, label }: { now: ThreadsAt; label: (lock: string) => string }) {
  return (
    <table
      className="border-collapse"
      data-testid="threads-table"
      aria-label="Threads at this step"
    >
      <thead>
        <tr>
          <th className={th}>Thread</th>
          <th className={th}>State</th>
          <th className={th}>At</th>
          <th className={th}>Holds</th>
          <th className={th}>Waiting for</th>
        </tr>
      </thead>
      <tbody>
        {now.threads.map((t) => (
          <tr
            key={t.id}
            data-testid={`thread-row-${t.id}`}
            className={
              t.deadlocked ? 'bg-red-50 text-red-800 dark:bg-red-950 dark:text-red-200' : ''
            }
          >
            <td className={td}>
              {t.current && '▶ '}
              {t.name}
              {t.deadlocked && <span className="ml-1 font-semibold">deadlocked</span>}
              {t.stuck && <span className="ml-1 text-red-600">stuck behind the deadlock</span>}
            </td>
            <td className={td}>
              <span
                className="mr-1 inline-block h-2 w-2 rounded-sm"
                style={{ background: STATE_COLORS[t.state] }}
              />
              {t.state}
            </td>
            <td className={`${td} font-mono`}>{t.at ? `${t.at.method}:${t.at.line}` : '—'}</td>
            <td className={td}>{t.holds.length ? t.holds.map(label).join(', ') : '—'}</td>
            <td className={td}>{t.waitingOn !== undefined ? label(t.waitingOn) : '—'}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function LockTable({ now, names }: { now: ThreadsAt; names: ReadonlyMap<number, string> }) {
  const n = (ids: number[]) => (ids.length ? ids.map((id) => names.get(id) ?? id).join(', ') : '—');
  return (
    <table className="border-collapse" data-testid="locks-table" aria-label="Who holds what">
      <caption className="pb-1 text-left font-medium">Who holds what</caption>
      <thead>
        <tr>
          <th className={th}>Monitor</th>
          <th className={th}>Held by</th>
          <th className={th}>Blocked on it</th>
          <th className={th}>Waiting (wait / join)</th>
        </tr>
      </thead>
      <tbody>
        {now.locks.length === 0 && (
          <tr>
            <td className={`${td} text-slate-500 dark:text-slate-400`} colSpan={4}>
              No monitor is held or waited for at this step.
            </td>
          </tr>
        )}
        {now.locks.map((r) => (
          <tr key={r.lock} data-testid={`lock-row-${r.lock}`}>
            <td className={`${td} font-mono`}>{r.label}</td>
            <td className={td}>{r.owner !== undefined ? (names.get(r.owner) ?? r.owner) : '—'}</td>
            <td className={td}>{n(r.blocked)}</td>
            <td className={td}>{n(r.waiting)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** The wait-for graph at this step: threads in a circle, an arrow per "waits for". */
function WaitGraph({
  now,
  names,
  label,
}: {
  now: ThreadsAt;
  names: ReadonlyMap<number, string>;
  label: (lock: string) => string;
}) {
  const ids = [...new Set(now.graph.edges.flatMap((e) => [e.from, e.to]))].sort((x, y) => x - y);
  const W = 360;
  const NODE_W = 104;
  const ring = ids.filter((id) => now.graph.deadlocked.has(id));
  const rest = ids.filter((id) => !now.graph.deadlocked.has(id));
  const H =
    ring.length > 0 && rest.length > 0
      ? ring.length > 2
        ? 230
        : 190
      : ring.length > 2
        ? 170
        : 110;
  const pos = new Map<number, { x: number; y: number }>();
  if (ring.length === 2) {
    pos.set(ring[0]!, { x: 70, y: 50 });
    pos.set(ring[1]!, { x: W - 70, y: 50 });
  } else {
    ring.forEach((id, k) => {
      const a = -Math.PI / 2 + (2 * Math.PI * k) / ring.length;
      pos.set(id, { x: W / 2 + 120 * Math.cos(a), y: 75 + 55 * Math.sin(a) });
    });
  }
  const rowY = ring.length === 0 ? 50 : H - 25;
  rest.forEach((id, k) => {
    const step = rest.length === 1 ? 0 : (W - 2 * 70) / (rest.length - 1);
    pos.set(id, { x: rest.length === 1 ? 70 : 70 + k * step, y: rowY });
  });
  const inCycle = (e: WaitEdge) =>
    now.graph.deadlocked.has(e.from) && now.graph.deadlocked.has(e.to);
  return (
    <figure data-testid="wait-for-graph">
      <figcaption className="pb-1 font-medium">Wait-for graph</figcaption>
      <svg width={W} height={H} role="img" aria-label="Wait-for graph">
        <defs>
          <marker
            id="wf-arrow"
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerWidth="7"
            markerHeight="7"
            orient="auto-start-reverse"
          >
            <path d="M0,0 L10,5 L0,10 Z" fill="#475569" />
          </marker>
          <marker
            id="wf-arrow-red"
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerWidth="7"
            markerHeight="7"
            orient="auto-start-reverse"
          >
            <path d="M0,0 L10,5 L0,10 Z" fill={RED} />
          </marker>
        </defs>
        {now.graph.edges.map((e) => {
          const a = pos.get(e.from)!;
          const b = pos.get(e.to)!;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const len = Math.hypot(dx, dy) || 1;
          const ux = dx / len;
          const uy = dy / len;
          // bend each edge to its own side, so A→B and B→A don't overlap
          const nx = -uy;
          const ny = ux;
          const mx = (a.x + b.x) / 2 + nx * 30;
          const my = (a.y + b.y) / 2 + ny * 30;
          // leave and enter the pill-shaped nodes at their edge
          const clip = (u: number, v: number) =>
            Math.min(NODE_W / 2 / Math.abs(u || 1e-9), 12 / Math.abs(v || 1e-9));
          const sx = a.x + ux * clip(ux, uy);
          const sy = a.y + uy * clip(ux, uy);
          const ex = b.x - ux * clip(ux, uy);
          const ey = b.y - uy * clip(ux, uy);
          // label just outside the middle of the curve
          const lx = (sx + 2 * mx + ex) / 4 + nx * 10;
          const ly = (sy + 2 * my + ey) / 4 + ny * 10 + 3;
          const red = inCycle(e);
          return (
            <g key={`${e.from}-${e.to}`} data-testid="wait-edge" data-red={red}>
              <path
                d={`M${sx},${sy} Q${mx},${my} ${ex},${ey}`}
                fill="none"
                stroke={red ? RED : '#475569'}
                strokeWidth={red ? 2 : 1.2}
                strokeDasharray={e.kind === 'join' ? '4 3' : undefined}
                markerEnd={`url(#${red ? 'wf-arrow-red' : 'wf-arrow'})`}
              />
              <text x={lx} y={ly} fontSize={9} textAnchor="middle" fill={red ? RED : '#64748b'}>
                {e.kind === 'join' ? 'join()' : label(e.lock)}
              </text>
            </g>
          );
        })}
        {ids.map((id) => {
          const p = pos.get(id)!;
          const red = now.graph.deadlocked.has(id);
          const name = names.get(id) ?? `thread ${id}`;
          return (
            <g key={id}>
              <rect
                x={p.x - NODE_W / 2}
                y={p.y - 11}
                width={NODE_W}
                height={22}
                rx={11}
                fill={red ? '#fee2e2' : '#f1f5f9'}
                stroke={red ? RED : '#94a3b8'}
                strokeWidth={red ? 2 : 1}
              />
              <text
                x={p.x}
                y={p.y + 3}
                fontSize={9}
                textAnchor="middle"
                fill={red ? '#991b1b' : '#334155'}
              >
                {name.length > 18 ? `${name.slice(0, 17)}…` : name}
                <title>{name}</title>
              </text>
            </g>
          );
        })}
      </svg>
    </figure>
  );
}

/**
 * Sequence diagram of a whole trace (J11): one lifeline per object (and per class for static
 * code), call / «create» / return arrows with arguments and values, self-calls as loops,
 * exceptions in red with their stack. The message at the current step is marked; later ones are
 * faded. Clicking an arrow jumps the player to its step.
 */
import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type Ref,
} from 'react';
import type { Trace } from '@/core';
import {
  buildSequence,
  messageAt,
  stackLines,
  type Activation,
  type Lifeline,
  type SeqMessage,
  type SequenceModel,
} from './model';

const COL_W = 150;
const PAD_X = 24;
const HEAD_H = 42;
const ROW_H = 26;
const TOP = 14;
const LOOP_W = 28;
const ACT_W = 10;
/** Rows drawn at once; long traces show a window around the current message. */
export const SEQUENCE_WINDOW = 300;
/**
 * The window moves in blocks of this many rows (J21 perf pass): stepping within a block leaves
 * every row where it was, so only the rows whose current / future flag changed re-render.
 */
export const SEQUENCE_WINDOW_STEP = 50;

const THREAD_COLORS = ['#334155', '#7c3aed', '#0e7490', '#b45309', '#be185d', '#15803d'];
const RED = '#dc2626';

export interface SequenceViewProps {
  trace: Trace;
  /** Current player step. */
  index: number;
  onSeek?: (step: number) => void;
}

export function SequenceView({ trace, index, onSeek }: SequenceViewProps) {
  const [collapseJdk, setCollapseJdk] = useState(true);
  const model = useMemo(() => buildSequence(trace, { collapseJdk }), [trace, collapseJdk]);
  const current = messageAt(model, index);
  const currentRef = useRef<SVGGElement>(null);
  const seekRef = useRef(onSeek);
  useEffect(() => {
    seekRef.current = onSeek;
  });
  const stableSeek = useCallback((step: number) => seekRef.current?.(step), []);
  const seek = onSeek ? stableSeek : undefined;
  const labels = useMemo(
    () => new Map(model.lifelines.map((l) => [l.id, lifelineLabel(l)])),
    [model],
  );

  useEffect(() => {
    const el = currentRef.current as (SVGGElement & { scrollIntoView?: unknown }) | null;
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  }, [current]);

  const jdkInTrace = model.hiddenCalls > 0 || model.lifelines.some((l) => !l.user);

  if (model.messages.length === 0) {
    return (
      <div data-testid="sequence-view" className="text-slate-500">
        <Toolbar
          collapseJdk={collapseJdk}
          setCollapseJdk={setCollapseJdk}
          model={model}
          showToggle={jdkInTrace}
        />
        <p>No method calls in this trace yet.</p>
      </div>
    );
  }

  // Window of rows around the current message.
  const total = model.messages.length;
  const start =
    total <= SEQUENCE_WINDOW
      ? 0
      : Math.max(
          0,
          Math.min(
            total - SEQUENCE_WINDOW,
            Math.floor(
              (Math.max(current, 0) - Math.floor(SEQUENCE_WINDOW / 2)) / SEQUENCE_WINDOW_STEP,
            ) * SEQUENCE_WINDOW_STEP,
          ),
        );
  const end = Math.min(total, start + SEQUENCE_WINDOW);
  const rows = model.messages.slice(start, end);

  const col = new Map(model.lifelines.map((l, i) => [l.id, i]));
  const x = (id: string) => PAD_X + (col.get(id) ?? 0) * COL_W + COL_W / 2;
  const y = (row: number) => TOP + (row - start) * ROW_H + ROW_H / 2;
  const width = PAD_X * 2 + model.lifelines.length * COL_W + LOOP_W;
  const height = TOP + rows.length * ROW_H + 12;
  const multiThread = model.threads.length > 1;
  const color = (m: SeqMessage) =>
    m.kind === 'throw' || m.kind === 'exception'
      ? RED
      : multiThread
        ? THREAD_COLORS[model.threads.findIndex((t) => t.id === m.threadId) % THREAD_COLORS.length]!
        : THREAD_COLORS[0]!;
  const actX = (a: Activation) => x(a.lifeline) - ACT_W / 2 + a.level * (ACT_W / 2 + 1);
  const shown = current >= 0 ? model.messages[current]! : null;

  return (
    <div data-testid="sequence-view" className="text-[11px] text-slate-700 dark:text-slate-200">
      <Toolbar
        collapseJdk={collapseJdk}
        setCollapseJdk={setCollapseJdk}
        model={model}
        showToggle={jdkInTrace}
      />
      {(start > 0 || end < total) && (
        <p className="mb-1 text-slate-500 dark:text-slate-400" data-testid="sequence-window">
          Showing messages {start + 1}–{end} of {total} (around the current step).
        </p>
      )}
      <div className="sticky top-0 z-10 bg-white/95 dark:bg-slate-950/95">
        <svg width={width} height={HEAD_H} aria-hidden="true">
          {model.lifelines.map((l) => (
            <Head key={l.id} l={l} cx={x(l.id)} />
          ))}
        </svg>
      </div>
      <svg
        width={width}
        height={height}
        role="img"
        aria-label="Sequence diagram"
        data-testid="sequence-svg"
      >
        <defs>
          <marker
            id="seq-solid"
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerWidth="7"
            markerHeight="7"
            orient="auto-start-reverse"
          >
            <path d="M0,0 L10,5 L0,10 z" fill="context-stroke" />
          </marker>
          <marker
            id="seq-open"
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerWidth="7"
            markerHeight="7"
            orient="auto-start-reverse"
          >
            <path d="M0,0 L10,5 L0,10" fill="none" stroke="context-stroke" strokeWidth="1.5" />
          </marker>
        </defs>
        {current >= start && current < end && (
          <rect
            data-testid="sequence-current-band"
            x={0}
            y={y(current) - ROW_H / 2}
            width={width}
            height={ROW_H}
            className="fill-sky-100 dark:fill-sky-950"
          />
        )}
        {model.lifelines.map((l) => {
          const from = l.createdRow !== undefined && l.createdRow >= start ? y(l.createdRow) : 0;
          return (
            <line
              key={l.id}
              x1={x(l.id)}
              x2={x(l.id)}
              y1={from}
              y2={height}
              strokeDasharray="4 3"
              className={
                l.user
                  ? 'stroke-slate-300 dark:stroke-slate-600'
                  : 'stroke-slate-200 dark:stroke-slate-800'
              }
            />
          );
        })}
        {model.activations
          .filter((a) => a.to >= start && a.from < end)
          .map((a, i) => (
            <rect
              key={i}
              data-testid="sequence-activation"
              data-lifeline={a.lifeline}
              x={actX(a)}
              y={Math.max(y(a.from), 0)}
              width={ACT_W}
              height={Math.max(4, y(Math.min(a.to, end - 1)) - Math.max(y(a.from), 0))}
              className="fill-white stroke-slate-400 dark:fill-slate-900 dark:stroke-slate-500"
            />
          ))}
        {rows.map((m) => (
          <Message
            key={m.row}
            m={m}
            y={y(m.row)}
            from={m.from === '' ? x(m.to) - COL_W / 2 + 8 : x(m.from)}
            to={x(m.to)}
            color={color(m)}
            current={m.row === current}
            future={m.row > current}
            fromLabel={labels.get(m.from) ?? ''}
            toLabel={labels.get(m.to) ?? ''}
            onSeek={seek}
            gRef={m.row === current ? currentRef : undefined}
          />
        ))}
      </svg>
      {shown && <Details m={shown} model={model} />}
    </div>
  );
}

function Toolbar({
  collapseJdk,
  setCollapseJdk,
  model,
  showToggle,
}: {
  collapseJdk: boolean;
  setCollapseJdk: (v: boolean) => void;
  model: SequenceModel;
  showToggle: boolean;
}) {
  return (
    <div className="mb-1 flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
      <span data-testid="sequence-counts">
        {model.lifelines.length} lifelines · {model.messages.length} messages
      </span>
      {showToggle && (
        <label className="flex items-center gap-1">
          <input
            type="checkbox"
            checked={collapseJdk}
            onChange={(e) => setCollapseJdk(e.target.checked)}
          />
          Collapse JDK calls
          {collapseJdk && model.hiddenCalls > 0 && ` (${model.hiddenCalls} hidden)`}
        </label>
      )}
      {model.threads.length > 1 && (
        <span className="flex gap-2" data-testid="sequence-threads">
          {model.threads.map((t, i) => (
            <span key={t.id} style={{ color: THREAD_COLORS[i % THREAD_COLORS.length] }}>
              ■ {t.name}
            </span>
          ))}
        </span>
      )}
    </div>
  );
}

function Head({ l, cx }: { l: Lifeline; cx: number }) {
  const w = COL_W - 18;
  const stereotype = l.client ? '«client»' : l.kind === 'class' ? '«class»' : l.user ? '' : '«JDK»';
  return (
    <g data-testid="sequence-lifeline" data-id={l.id} data-cls={l.cls}>
      <rect
        x={cx - w / 2}
        y={4}
        width={w}
        height={HEAD_H - 8}
        rx={l.client ? 10 : 2}
        className={
          l.user
            ? 'fill-white stroke-slate-400 dark:fill-slate-900 dark:stroke-slate-500'
            : 'fill-slate-50 stroke-slate-300 dark:fill-slate-900 dark:stroke-slate-700'
        }
      />
      {stereotype && (
        <text x={cx} y={15} textAnchor="middle" className="fill-slate-400 text-[9px]">
          {stereotype}
        </text>
      )}
      <text
        x={cx}
        y={stereotype ? 28 : 23}
        textAnchor="middle"
        className="fill-slate-800 text-[11px] font-medium dark:fill-slate-100"
      >
        {l.kind === 'object' ? (
          <>
            <tspan textDecoration="underline">:{l.cls}</tspan>
            <tspan className="fill-slate-400 font-normal"> {l.ref}</tspan>
          </>
        ) : (
          l.cls
        )}
      </text>
    </g>
  );
}

const Message = memo(function Message({
  m,
  y,
  from,
  to,
  color,
  current,
  future,
  fromLabel,
  toLabel,
  onSeek,
  gRef,
}: {
  m: SeqMessage;
  y: number;
  from: number;
  to: number;
  color: string;
  current: boolean;
  future: boolean;
  fromLabel: string;
  toLabel: string;
  onSeek: ((step: number) => void) | undefined;
  gRef: Ref<SVGGElement> | undefined;
}) {
  const dashed = m.kind === 'return' || m.kind === 'create';
  const marker = m.kind === 'return' || m.kind === 'create' ? 'url(#seq-open)' : 'url(#seq-solid)';
  const seek = () => onSeek?.(m.step);
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      seek();
    }
  };
  const title =
    `Step ${m.step} · ${m.detail}` +
    (m.stack && m.stack.length > 0 ? `\n${stackLines(m).join('\n')}` : '');
  const text = m.kind === 'create' ? `«create» ${m.label}` : m.label;
  const aria =
    m.kind === 'exception'
      ? `${m.label} thrown in ${toLabel}, step ${m.step}`
      : `${m.kind} ${m.label || '(void)'} from ${fromLabel || 'thread start'} to ${toLabel}, step ${m.step}`;

  let shape;
  let tx: number;
  let anchor: 'start' | 'middle' | 'end' = 'middle';
  if (m.kind === 'exception') {
    shape = (
      <g stroke={RED} strokeWidth={2}>
        <line x1={to - 5} y1={y - 5} x2={to + 5} y2={y + 5} />
        <line x1={to + 5} y1={y - 5} x2={to - 5} y2={y + 5} />
      </g>
    );
    tx = to + 10;
    anchor = 'start';
  } else if (m.self) {
    const x0 = to + ACT_W / 2;
    shape = (
      <path
        d={`M${x0},${y - 6} h${LOOP_W} v12 h-${LOOP_W - 2}`}
        fill="none"
        stroke={color}
        strokeDasharray={dashed ? '4 3' : undefined}
        markerEnd={marker}
      />
    );
    tx = x0 + LOOP_W + 4;
    anchor = 'start';
  } else {
    const dir = to >= from ? 1 : -1;
    const x1 = from + (dir * ACT_W) / 2;
    const x2 = to - (dir * ACT_W) / 2;
    shape = (
      <line
        x1={x1}
        y1={y + 4}
        x2={x2}
        y2={y + 4}
        stroke={color}
        strokeWidth={m.kind === 'throw' ? 1.5 : 1}
        strokeDasharray={dashed ? '4 3' : undefined}
        markerEnd={marker}
      />
    );
    tx = (x1 + x2) / 2;
  }

  return (
    <g
      ref={gRef}
      role="button"
      tabIndex={0}
      aria-label={aria}
      aria-current={current ? 'step' : undefined}
      data-testid="sequence-message"
      data-kind={m.kind}
      data-step={m.step}
      data-from={m.from}
      data-to={m.to}
      data-current={current || undefined}
      opacity={future ? 0.45 : 1}
      onClick={seek}
      onKeyDown={onKey}
      className="cursor-pointer outline-none focus-visible:opacity-100"
    >
      <title>{title}</title>
      {/* wide invisible hit area */}
      <rect
        x={Math.min(from, to) - 4}
        y={y - ROW_H / 2}
        width={Math.abs(to - from) + (m.self || m.kind === 'exception' ? LOOP_W + 120 : 8)}
        height={ROW_H}
        fill="transparent"
      />
      {shape}
      <text
        x={tx}
        y={m.self || m.kind === 'exception' ? y + 3 : y}
        textAnchor={anchor}
        fill={m.kind === 'throw' || m.kind === 'exception' ? RED : undefined}
        className={`text-[10px] ${current ? 'font-semibold' : ''} ${
          m.kind === 'throw' || m.kind === 'exception' ? '' : 'fill-slate-700 dark:fill-slate-200'
        }`}
      >
        {text}
      </text>
    </g>
  );
});

function Details({ m, model }: { m: SeqMessage; model: SequenceModel }) {
  return (
    <div
      data-testid="sequence-details"
      className={`mt-1 border-t border-slate-200 pt-1 font-mono text-[10px] dark:border-slate-800 ${
        m.kind === 'throw' || m.kind === 'exception' ? 'text-red-700 dark:text-red-400' : ''
      }`}
    >
      <div>
        Step {m.step} · {m.file}:{m.line} · {m.detail}
        {model.threads.length > 1 &&
          ` · ${model.threads.find((t) => t.id === m.threadId)?.name ?? ''}`}
      </div>
      {m.stack && m.stack.length > 0 && (
        <pre data-testid="sequence-stack" className="whitespace-pre-wrap">
          {stackLines(m).join('\n')}
        </pre>
      )}
    </div>
  );
}

function lifelineLabel(l: Lifeline): string {
  return l.kind === 'object' ? `:${l.cls} ${l.ref ?? ''}`.trim() : l.cls;
}

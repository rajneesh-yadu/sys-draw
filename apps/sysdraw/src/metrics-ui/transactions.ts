/**
 * Transaction timeline helpers (M03). Pure (no React): labels and colours per span kind, the
 * time axis, lane rows with positions in %, and the chaos-event edit behind "Fail step N".
 * The timings come from the engine (`SimResult.transactions`); nothing is computed here.
 */
import {
  ChaosEventSchema,
  type ChaosEvent,
  type TransactionTimeline,
  type TxnRun,
  type TxnSpan,
  type TxnSpanKind,
} from '@/store';

export interface TxnKindMeta {
  label: string;
  /** Tailwind classes for the bar. Never colour alone: the bar also carries its label. */
  bar: string;
  /** Drawn as a hatched band behind other bars (a time window, not work). */
  window?: boolean;
}

export const TXN_KIND_META: Record<TxnSpanKind, TxnKindMeta> = {
  step: { label: 'Step', bar: 'bg-sky-600 text-white' },
  'failed-step': { label: 'Failed step', bar: 'bg-red-600 text-white' },
  compensation: { label: 'Compensation', bar: 'bg-amber-500 text-slate-900' },
  'event-delivery': { label: 'Event delivery', bar: 'bg-violet-500 text-white' },
  commit: { label: 'Commit', bar: 'bg-slate-600 text-white' },
  'outbox-relay': { label: 'Outbox relay', bar: 'bg-teal-600 text-white' },
  publish: { label: 'Broker', bar: 'bg-indigo-500 text-white' },
  projection: { label: 'Read model update', bar: 'bg-emerald-600 text-white' },
  'stale-read': {
    label: 'Stale reads',
    bar: 'border border-dashed border-amber-500 bg-amber-100/70 text-amber-900 dark:bg-amber-900/30 dark:text-amber-200',
    window: true,
  },
  duplicate: {
    label: 'Duplicate delivery',
    bar: 'border border-rose-500 bg-rose-100 text-rose-900 dark:bg-rose-900/40 dark:text-rose-100',
  },
};

/** Nice tick step (1, 2, 5 × 10^k) so the axis has about `target` ticks. */
export function niceStep(maxMs: number, target = 5): number {
  if (!(maxMs > 0)) return 1;
  const raw = maxMs / target;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const m = raw / pow;
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * pow;
}

export function axisTicks(maxMs: number, target = 5): number[] {
  const step = niceStep(maxMs, target);
  const ticks: number[] = [];
  for (let t = 0; t <= maxMs + 1e-9; t += step) ticks.push(Number(t.toPrecision(12)));
  return ticks;
}

/** Axis end: the run's settle time rounded up to a tick. */
export function axisEnd(run: TxnRun): number {
  const max = Math.max(run.settledMs, ...run.spans.map((s) => s.endMs), 1);
  const step = niceStep(max);
  return Math.ceil(max / step - 1e-9) * step;
}

export interface PlacedSpan extends TxnSpan {
  leftPct: number;
  widthPct: number;
}

export interface LaneRow {
  nodeId: string;
  label: string;
  spans: PlacedSpan[];
}

/** One row per lane that has spans in this run (lane order kept), spans placed in %. */
export function laneRows(t: TransactionTimeline, run: TxnRun, endMs = axisEnd(run)): LaneRow[] {
  const place = (s: TxnSpan): PlacedSpan => ({
    ...s,
    leftPct: (s.startMs / endMs) * 100,
    widthPct: Math.max(0.6, ((s.endMs - s.startMs) / endMs) * 100),
  });
  return t.lanes
    .map((l) => ({
      ...l,
      spans: run.spans
        .filter((s) => s.lane === l.nodeId)
        // windows first, so work bars draw on top
        .sort(
          (a, b) => Number(!!TXN_KIND_META[b.kind].window) - Number(!!TXN_KIND_META[a.kind].window),
        )
        .map(place),
    }))
    .filter((l) => l.spans.length > 0);
}

/** Every span in time order (the text view of the chart). */
export function spansInOrder(run: TxnRun): TxnSpan[] {
  return [...run.spans].sort((a, b) => a.startMs - b.startMs || a.endMs - b.endMs);
}

/** Option labels for the run picker: "All steps succeed", "Step 4 (payments) fails". */
export function runLabel(t: TransactionTimeline, index: number): string {
  const run = t.runs[index];
  if (!run || run.failedStep === undefined)
    return t.style === 'none' ? 'Write' : 'All steps succeed';
  const span = run.spans.find((s) => s.kind === 'failed-step');
  const who = span ? (t.lanes.find((l) => l.nodeId === span.lane)?.label ?? span.lane) : '';
  return `Step ${run.failedStep}${who ? ` (${who})` : ''} fails`;
}

/** Kinds that appear in a run, for the legend. */
export function kindsIn(run: TxnRun): TxnSpanKind[] {
  return Object.keys(TXN_KIND_META).filter((k) =>
    run.spans.some((s) => s.kind === k),
  ) as TxnSpanKind[];
}

/**
 * The board's events with this saga's "step fails" event set to `step` (0 = removed). Keeps the
 * existing event's id and timing when there is one.
 */
export function withSagaFailure(
  events: readonly ChaosEvent[],
  sagaNodeId: string,
  step: number,
  newId: () => string = () => `evt_${Math.random().toString(36).slice(2, 14)}`,
): ChaosEvent[] {
  const existing = events.find((e) => e.kind === 'sagaStepFailure' && e.nodeId === sagaNodeId);
  const rest = events.filter((e) => e !== existing);
  if (step <= 0) return rest;
  const ev = ChaosEventSchema.parse({
    id: existing?.id ?? newId(),
    kind: 'sagaStepFailure',
    atSec: existing?.atSec ?? 0,
    ...(existing?.durationSec !== undefined ? { durationSec: existing.durationSec } : {}),
    nodeId: sagaNodeId,
    step,
  });
  const at = existing ? events.indexOf(existing) : -1;
  if (at < 0) return [...rest, ev];
  const next = [...events];
  next[at] = ev;
  return next;
}

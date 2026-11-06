/**
 * Transactions over time (M03): one swimlane timeline per business flow that runs a saga or a
 * transactional outbox. Lanes are the components; bars are saga steps, the failed step, the
 * compensations (in reverse), event deliveries, the outbox relay, broker, read-model update,
 * the stale-read window and duplicate deliveries. Times are the engine's mean times
 * (`SimResult.transactions`); every bar opens the formula behind it. "Show as list" is the text
 * view of the same data.
 */
import { useId, useState } from 'react';
import {
  formatMs,
  useBoardStore,
  useBoardStoreApi,
  useSimulationStore,
  type TransactionTimeline,
  type TxnSpan,
} from '@/store';
import {
  axisEnd,
  axisTicks,
  kindsIn,
  laneRows,
  runLabel,
  spansInOrder,
  TXN_KIND_META,
  withSagaFailure,
} from './transactions';

const input =
  'rounded border border-slate-300 bg-white px-1.5 py-0.5 text-xs focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:outline-none dark:border-slate-600 dark:bg-slate-800';
const btn =
  'inline-flex items-center gap-1 rounded border border-slate-300 px-2 py-0.5 text-xs text-slate-700 hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:outline-none disabled:opacity-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800';

export function TransactionsPanel() {
  const transactions = useSimulationStore((s) => s.result?.transactions);
  const [picked, setPicked] = useState(0);
  const id = useId();
  if (!transactions || transactions.length === 0) return null;
  const t = transactions[Math.min(picked, transactions.length - 1)] as TransactionTimeline;
  const subject = (x: TransactionTimeline) =>
    `${x.flowName} — ${x.lanes[0]?.label ?? ''}${x.style === 'none' ? ' (outbox)' : ` (${x.style} saga)`}`;
  return (
    <section
      aria-label="Transactions over time"
      data-testid="transactions-panel"
      className="space-y-2 border-t border-slate-100 p-3 dark:border-slate-800"
    >
      <div className="flex flex-wrap items-center gap-3">
        <h3 className="text-[10px] font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
          Transactions over time
        </h3>
        {transactions.length > 1 ? (
          <label className="flex items-center gap-1 text-xs" htmlFor={`${id}-flow`}>
            Flow
            <select
              id={`${id}-flow`}
              className={input}
              value={Math.min(picked, transactions.length - 1)}
              onChange={(e) => setPicked(Number(e.target.value))}
            >
              {transactions.map((x, i) => (
                <option key={x.id} value={i}>
                  {subject(x)}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <span className="text-xs text-slate-600 dark:text-slate-300">{subject(t)}</span>
        )}
      </div>
      <TransactionView key={`${t.id}:${t.selectedRun}`} t={t} />
    </section>
  );
}

function TransactionView({ t }: { t: TransactionTimeline }) {
  const id = useId();
  const board = useBoardStoreApi();
  const events = useBoardStore((s) => s.doc.scenario.events);
  const [runIndex, setRunIndex] = useState(t.selectedRun);
  const [focus, setFocus] = useState<TxnSpan | null>(null);
  const [error, setError] = useState<string | null>(null);
  const run = t.runs[runIndex] ?? t.runs[0]!;
  const end = axisEnd(run);
  const rows = laneRows(t, run, end);
  const ticks = axisTicks(end);
  const hasEvent = t.eventId !== undefined;

  const setChaos = (step: number) => {
    if (!t.sagaNodeId) return;
    const res = board.getState().dispatch({
      type: 'updateScenario',
      patch: { events: withSagaFailure(events, t.sagaNodeId, step) },
    });
    setError(res.ok ? null : res.reason);
  };

  return (
    <div className="space-y-2">
      {t.runs.length > 1 && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <label className="flex items-center gap-1" htmlFor={`${id}-run`}>
            What happens
            <select
              id={`${id}-run`}
              className={input}
              value={runIndex}
              onChange={(e) => {
                setRunIndex(Number(e.target.value));
                setFocus(null);
              }}
            >
              {t.runs.map((r, i) => (
                <option key={r.failedStep ?? 0} value={i}>
                  {runLabel(t, i)}
                  {i === t.selectedRun && hasEvent ? ' — chaos event' : ''}
                </option>
              ))}
            </select>
          </label>
          {runIndex > 0 && !(hasEvent && runIndex === t.selectedRun) && (
            <button type="button" className={btn} onClick={() => setChaos(runIndex)}>
              {hasEvent
                ? `Chaos event: fail step ${runIndex} instead`
                : `Add chaos event: fail step ${runIndex}`}
            </button>
          )}
          {hasEvent && (
            <button type="button" className={btn} onClick={() => setChaos(0)}>
              Remove chaos event
            </button>
          )}
          {error && (
            <span role="alert" className="text-red-600">
              {error}
            </span>
          )}
        </div>
      )}

      <p className="text-xs text-slate-600 dark:text-slate-300" data-testid="txn-summary">
        {run.outcome === 'compensated'
          ? `Step ${run.failedStep} fails: ${run.spans.filter((s) => s.kind === 'compensation').length} compensation(s) undo the earlier steps; saga ends at ${formatMs(run.doneMs)}.`
          : t.style === 'none'
            ? `Committed at ${formatMs(run.doneMs)}.`
            : `All ${t.steps} steps succeed; saga ends at ${formatMs(run.doneMs)}.`}
        {run.settledMs > run.doneMs + 1e-9
          ? ` Everything settled (events, read models) at ${formatMs(run.settledMs)}.`
          : ''}
      </p>

      <div role="group" aria-label="Transaction timeline" className="text-[11px]">
        {rows.map((row) => (
          <div key={row.nodeId} className="flex items-center gap-2 py-0.5">
            <div
              className="w-28 shrink-0 truncate text-right text-slate-600 dark:text-slate-300"
              title={row.label}
            >
              {row.label}
            </div>
            <div className="relative h-5 flex-1 rounded bg-slate-50 dark:bg-slate-900">
              {row.spans.map((s) => {
                const meta = TXN_KIND_META[s.kind];
                return (
                  <button
                    key={s.id}
                    type="button"
                    data-kind={s.kind}
                    aria-label={`${s.label}: ${formatMs(s.startMs)} to ${formatMs(s.endMs)}`}
                    aria-pressed={focus?.id === s.id}
                    title={`${s.label} (${formatMs(s.startMs)} → ${formatMs(s.endMs)})`}
                    onClick={() => setFocus(focus?.id === s.id ? null : s)}
                    className={`absolute top-0 h-5 overflow-hidden rounded px-1 text-left text-[10px] leading-5 whitespace-nowrap focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:outline-none ${meta.bar} ${meta.window ? 'opacity-80' : ''} ${focus?.id === s.id ? 'ring-2 ring-sky-400' : ''}`}
                    style={{ left: `${s.leftPct}%`, width: `${s.widthPct}%` }}
                  >
                    {s.label}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
        <div className="flex gap-2" aria-hidden="true">
          <div className="w-28 shrink-0" />
          <div className="relative h-4 flex-1 text-[10px] text-slate-500">
            {ticks.map((tick) => (
              <span
                key={tick}
                className="absolute -translate-x-1/2"
                style={{ left: `${(tick / end) * 100}%` }}
              >
                {formatMs(tick)}
              </span>
            ))}
          </div>
        </div>
      </div>

      <ul className="flex flex-wrap gap-2 text-[10px]" aria-label="Legend">
        {kindsIn(run).map((k) => (
          <li key={k} className="flex items-center gap-1">
            <span className={`inline-block h-2.5 w-4 rounded ${TXN_KIND_META[k].bar}`} />
            {TXN_KIND_META[k].label}
          </li>
        ))}
      </ul>

      {focus && (
        <p className="rounded bg-slate-50 p-2 text-xs dark:bg-slate-900" data-testid="txn-formula">
          <strong>{focus.label}</strong> ({formatMs(focus.startMs)} → {formatMs(focus.endMs)}):{' '}
          {focus.explain}
        </p>
      )}

      <details className="text-xs">
        <summary className="cursor-pointer text-slate-600 dark:text-slate-300">
          Show as list
        </summary>
        <table className="mt-1 w-full text-left">
          <thead>
            <tr className="text-slate-500">
              <th className="pr-2 font-normal">Start</th>
              <th className="pr-2 font-normal">End</th>
              <th className="pr-2 font-normal">Component</th>
              <th className="pr-2 font-normal">What</th>
              <th className="font-normal">How the time is computed</th>
            </tr>
          </thead>
          <tbody>
            {spansInOrder(run).map((s) => (
              <tr key={s.id} className="align-top">
                <td className="pr-2 tabular-nums">{formatMs(s.startMs)}</td>
                <td className="pr-2 tabular-nums">{formatMs(s.endMs)}</td>
                <td className="pr-2">
                  {t.lanes.find((l) => l.nodeId === s.lane)?.label ?? s.lane}
                </td>
                <td className="pr-2">{s.label}</td>
                <td className="text-slate-500 dark:text-slate-400">{s.explain}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>

      {t.notes.length > 0 && (
        <ul className="list-disc pl-4 text-xs text-slate-600 dark:text-slate-300">
          {t.notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

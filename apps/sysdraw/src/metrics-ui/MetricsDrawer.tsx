import { Maximize2, Minimize2 } from 'lucide-react';
import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import {
  formatMs,
  formatPercent,
  formatRps,
  formatUsd,
  useBoardStore,
  useBoardStoreApi,
  useSimulationStore,
  useSimulationStoreApi,
  utilizationLevel,
  type Finding,
  type Scenario,
  type SimResult,
} from '@/store';
import {
  bottleneckRows,
  flowFormula,
  flowName,
  regionFormula,
  regionRows,
  systemFormulas,
  type FlowField,
  type RegionField,
} from './formulas';
import { FormulaValue } from './FormulaValue';
import { FailuresPanel } from './FailuresPanel';
import { TransactionsPanel } from './TransactionsPanel';
import { NodeDetail } from './NodeDetail';
import {
  DRAWER_DEFAULT_HEIGHT,
  DRAWER_MAX_HEIGHT,
  DRAWER_MIN_HEIGHT,
  drawerBodyHeight,
  resizeByKey,
  type DrawerSize,
} from './drawer-size';

const btn =
  'rounded-md px-2 py-1 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--accent)] transition-[background-color,color] duration-150 cursor-pointer';

/**
 * Bottom drawer: header (status, Run, Maximize, Hide/Show) and, when open, system KPIs with
 * per-flow percentiles, the bottleneck list (click to select + focus on the canvas) and the
 * selected component's metrics. Reads only the store's simulation result.
 *
 * S21: the body can be resized upward (drag the top edge, or focus it and use the arrow keys,
 * Page Up/Down, Home/End; double-click maximises) and maximised to most of the window. Pass
 * `size` + `onSizeChange` to control (and persist) it; otherwise it keeps its own size.
 */
export function MetricsDrawer({
  defaultOpen = true,
  open: controlledOpen,
  onOpenChange,
  size,
  onSizeChange,
}: {
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  size?: DrawerSize;
  onSizeChange?: (size: DrawerSize) => void;
}) {
  const [ownOpen, setOwnOpen] = useState(defaultOpen);
  const open = controlledOpen ?? ownOpen;
  const setOpen = (next: boolean | ((prev: boolean) => boolean)) => {
    const resolved = typeof next === 'function' ? next(open) : next;
    if (controlledOpen === undefined) setOwnOpen(resolved);
    onOpenChange?.(resolved);
  };
  const [ownSize, setOwnSize] = useState<DrawerSize>({
    heightPx: DRAWER_DEFAULT_HEIGHT,
    maximized: false,
  });
  const current = size ?? ownSize;
  const setSize = (next: DrawerSize) => {
    if (!size) setOwnSize(next);
    onSizeChange?.(next);
  };
  const sim = useSimulationStoreApi();
  const body = useRef<HTMLDivElement>(null);
  const drag = useRef<{ startY: number; startH: number } | null>(null);

  const measured = () => body.current?.getBoundingClientRect().height || current.heightPx;
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    drag.current = { startY: e.clientY, startH: measured() };
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    // Dragging up (smaller clientY) grows the drawer.
    setSize({ heightPx: d.startH + (d.startY - e.clientY), maximized: false });
  };
  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    drag.current = null;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const next = resizeByKey(e.key, { ...current, heightPx: measured() });
    if (!next) return;
    e.preventDefault();
    setSize(next);
  };
  const toggleMaximized = () => {
    if (!open) setOpen(true);
    setSize({ ...current, maximized: !current.maximized });
  };

  return (
    <>
      {open && (
        <div
          role="separator"
          aria-orientation="horizontal"
          aria-label="Resize metrics panel"
          aria-controls="metrics-drawer-body"
          aria-valuemin={DRAWER_MIN_HEIGHT}
          aria-valuemax={DRAWER_MAX_HEIGHT}
          aria-valuenow={Math.round(current.heightPx)}
          aria-valuetext={
            current.maximized ? 'Maximised' : `${Math.round(current.heightPx)} pixels`
          }
          tabIndex={0}
          data-testid="metrics-resize"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onDoubleClick={toggleMaximized}
          onKeyDown={onKeyDown}
          title="Drag to resize (double-click to maximise)"
          className="group -mt-1 flex h-2 cursor-row-resize touch-none items-center justify-center focus-visible:outline-none"
        >
          <span className="h-1 w-10 rounded-full bg-[var(--border-strong)] group-hover:bg-[var(--accent)] group-focus-visible:bg-[var(--accent)] transition-colors duration-150" />
        </div>
      )}
      <div className="flex h-9 items-center gap-3 bg-[var(--bg-surface)]/50 px-3">
        <h2 className="text-xs font-semibold tracking-[-0.01em] text-[var(--text-primary)]">
          Metrics
        </h2>
        <RunStatus />
        <div className="ml-auto flex items-center gap-1">
          <button
            type="button"
            onClick={() => sim.getState().requestRun()}
            className="rounded-md bg-[var(--accent-tint)] px-2.5 py-1 text-xs font-medium text-[var(--accent)] hover:bg-[var(--accent)] hover:text-white focus-visible:outline-2 focus-visible:outline-[var(--accent)] transition-[background-color,color] duration-150 cursor-pointer"
            title="Simulate the board now (it also re-runs 300 ms after every change)"
          >
            Run
          </button>
          <button
            type="button"
            onClick={toggleMaximized}
            aria-pressed={open && current.maximized}
            aria-label={current.maximized && open ? 'Restore metrics size' : 'Maximise metrics'}
            title={
              current.maximized && open
                ? 'Restore size'
                : 'Maximise (more room for failures over time)'
            }
            className={`${btn} flex items-center`}
            data-testid="metrics-maximize"
          >
            {current.maximized && open ? (
              <Minimize2 size={14} aria-hidden />
            ) : (
              <Maximize2 size={14} aria-hidden />
            )}
          </button>
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-controls="metrics-drawer-body"
            title={`${open ? 'Hide' : 'Show'} Metrics drawer (Ctrl/⌘+J)`}
            className={btn}
          >
            {open ? 'Hide' : 'Show'}
          </button>
        </div>
      </div>
      {open && (
        <div
          id="metrics-drawer-body"
          ref={body}
          data-testid="metrics-body"
          data-maximized={current.maximized ? 'true' : undefined}
          style={{ height: drawerBodyHeight(current) }}
          className="overflow-y-auto border-t border-[var(--border-hairline)] bg-[var(--bg-elevated)]"
        >
          <DrawerBody />
        </div>
      )}
    </>
  );
}

function RunStatus() {
  const status = useSimulationStore((s) => s.status);
  const error = useSimulationStore((s) => s.error);
  const durationMs = useSimulationStore((s) => s.durationMs);
  const text =
    status === 'running'
      ? 'Simulating…'
      : status === 'error'
        ? `Simulation failed: ${error ?? 'unknown error'}`
        : status === 'done'
          ? `Up to date${durationMs !== null ? ` (${formatMs(durationMs)})` : ''}`
          : 'Not simulated yet';
  return (
    <span
      role="status"
      data-testid="sim-status"
      data-status={status}
      className={`truncate text-xs tabular-nums ${status === 'error' ? 'text-[var(--status-danger)]' : 'text-[var(--text-muted)]'}`}
    >
      {text}
    </span>
  );
}

function DrawerBody() {
  const result = useSimulationStore((s) => s.result);
  const scenario = useBoardStore((s) => s.doc.scenario);
  const nodes = useBoardStore((s) => s.doc.graph.nodes);
  const selection = useBoardStore((s) => s.selection);
  if (!result) {
    return (
      <div className="p-3 text-sm text-slate-600 dark:text-slate-400" data-testid="metrics-empty">
        <p>Results appear here after the first run.</p>
        {nodes.length === 0 && (
          <p className="mt-1">
            Add a client and a service to the canvas and connect them; the board simulates
            automatically after every change.
          </p>
        )}
      </div>
    );
  }
  const labelOf = (id: string) => nodes.find((n) => n.id === id)?.label;
  const selectedId = selection.find((id) => result.perNode[id] !== undefined);
  const selected = selectedId !== undefined ? result.perNode[selectedId] : undefined;
  return (
    <>
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] divide-x divide-[var(--border-hairline)]">
        <div className="space-y-4 p-3.5">
          <section aria-label="System" className="space-y-3.5">
            <SystemKpis result={result} scenario={scenario} />
            <FlowTable result={result} scenario={scenario} />
            <RegionTable result={result} />
          </section>
          <section aria-label="Bottlenecks" className="space-y-3">
            <Bottlenecks result={result} labelOf={labelOf} />
            <Findings findings={result.findings} />
          </section>
        </div>
        <section aria-label="Component" className="p-3.5">
          {selected && selectedId !== undefined ? (
            <NodeDetail label={labelOf(selectedId) ?? selectedId} m={selected} />
          ) : (
            <p className="text-xs text-[var(--text-muted)]">
              Select a component (or a bottleneck) to see its utilisation, queue and latency.
            </p>
          )}
        </section>
      </div>
      <FailuresPanel />
      <TransactionsPanel />
    </>
  );
}

function SystemKpis({ result, scenario }: { result: SimResult; scenario: Scenario }) {
  const f = systemFormulas(result, scenario);
  const errorRate = 1 - result.system.availability;
  const kpis: [string, string, string, boolean][] = [
    ['Throughput', formatRps(result.system.rps), f.rps, false],
    ['Error rate', formatPercent(errorRate), f.errorRate, errorRate > 0.001],
    ['Availability', formatPercent(result.system.availability), f.availability, false],
    ['Cost / month', formatUsd(result.system.costPerMonth), f.costPerMonth, false],
  ];
  return (
    <dl
      className="grid grid-cols-[repeat(auto-fit,minmax(6.5rem,1fr))] gap-2"
      data-testid="system-kpis"
    >
      {kpis.map(([label, value, formula, bad]) => (
        <div
          key={label}
          className="min-w-0 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-2"
        >
          <dt className="truncate text-[11px] font-medium text-[var(--text-muted)]">{label}</dt>
          <dd
            className={`mt-0.5 text-base font-semibold tabular-nums tracking-[-0.02em] ${bad ? 'text-[var(--status-danger)]' : 'text-[var(--text-primary)]'}`}
          >
            <FormulaValue label={label} formula={formula}>
              {value}
            </FormulaValue>
          </dd>
        </div>
      ))}
    </dl>
  );
}

const FLOW_COLS: [FlowField, string][] = [
  ['rps', 'rps'],
  ['p50', 'p50'],
  ['p95', 'p95'],
  ['p99', 'p99'],
  ['errorRate', 'Errors'],
];

function FlowTable({ result, scenario }: { result: SimResult; scenario: Scenario }) {
  const flows = Object.entries(result.perFlow);
  if (flows.length === 0) return null;
  return (
    <table className="w-full text-xs tabular-nums" data-testid="flow-table">
      <caption className="sr-only">Latency per flow</caption>
      <thead>
        <tr className="text-left text-[11px] text-[var(--text-muted)]">
          <th scope="col" className="pb-1 font-medium">
            Flow
          </th>
          {FLOW_COLS.map(([, h]) => (
            <th key={h} scope="col" className="pb-1 text-right font-medium">
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {flows.map(([id, f]) => {
          const name = flowName(id, scenario);
          const values: Record<FlowField, string> = {
            rps: formatRps(f.rps).replace(' rps', ''),
            p50: formatMs(f.p50),
            p95: formatMs(f.p95),
            p99: formatMs(f.p99),
            errorRate: formatPercent(f.errorRate),
          };
          return (
            <tr
              key={id}
              data-flow-id={id}
              className="border-t border-[var(--border-hairline)] hover:bg-[var(--bg-surface)]/50"
            >
              <th
                scope="row"
                className="max-w-0 truncate py-1 pr-2 text-left font-normal text-[var(--text-secondary)]"
                title={name}
              >
                {name}
              </th>
              {FLOW_COLS.map(([field, h]) => (
                <td key={field} className="py-1 text-right text-[var(--text-primary)]" data-col={field}>
                  <FormulaValue
                    label={`${h} of ${name}`}
                    formula={flowFormula(field, f, scenario)}
                    className={field === 'p99' ? 'font-semibold' : ''}
                  >
                    {values[field]}
                  </FormulaValue>
                </td>
              ))}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/**
 * Per user region (S10): where they are served from, network time, p50/p99 — the place to see
 * that far-away users pay the round trip.
 */
function RegionTable({ result }: { result: SimResult }) {
  const rows = regionRows(result);
  if (rows.length === 0) return null;
  const showErrors = rows.some((r) => r.m.errorRate > 0);
  const cols: [RegionField, string][] = [
    ['rps', 'rps'],
    ['servedFrom', 'From'],
    ['networkMs', 'Network'],
    ['p50', 'p50'],
    ['p99', 'p99'],
    ...(showErrors ? ([['errorRate', 'Errors']] as [RegionField, string][]) : []),
  ];
  return (
    <table className="w-full text-xs tabular-nums" data-testid="region-table">
      <caption className="mb-1 text-left text-[11px] font-semibold text-[var(--text-primary)]">
        Latency by user region
      </caption>
      <thead>
        <tr className="text-left text-[11px] text-[var(--text-muted)]">
          <th scope="col" className="pb-1 font-medium">
            Users in
          </th>
          {cols.map(([, h]) => (
            <th key={h} scope="col" className="pb-1 text-right font-medium">
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map(({ id, m }) => {
          const values: Record<RegionField, string> = {
            rps: formatRps(m.rps).replace(' rps', ''),
            servedFrom: m.servedFrom ?? '—',
            networkMs: formatMs(m.networkMs),
            p50: formatMs(m.p50),
            p99: formatMs(m.p99),
            errorRate: formatPercent(m.errorRate),
          };
          return (
            <tr
              key={id}
              data-region-id={id}
              className="border-t border-[var(--border-hairline)] hover:bg-[var(--bg-surface)]/50"
            >
              <th
                scope="row"
                className="max-w-0 truncate py-1 pr-2 text-left font-normal text-[var(--text-secondary)]"
                title={`${m.name}: ${m.users.toLocaleString('en-US')} users`}
              >
                {m.name}
              </th>
              {cols.map(([field, h]) => (
                <td key={field} className="py-1 text-right text-[var(--text-primary)]" data-col={field}>
                  <FormulaValue
                    label={`${h} for ${m.name}`}
                    formula={regionFormula(field, m)}
                    className={
                      field === 'p50'
                        ? 'font-semibold'
                        : field === 'errorRate' && m.errorRate > 0.001
                          ? 'text-[var(--status-danger)]'
                          : ''
                    }
                  >
                    {values[field]}
                  </FormulaValue>
                </td>
              ))}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function Bottlenecks({
  result,
  labelOf,
}: {
  result: SimResult;
  labelOf: (id: string) => string | undefined;
}) {
  const board = useBoardStoreApi();
  const sim = useSimulationStoreApi();
  const rows = bottleneckRows(result, labelOf);
  return (
    <div>
      <h3 className="mb-1 text-[11px] font-semibold text-[var(--text-primary)]">
        Bottlenecks
      </h3>
      {rows.length === 0 ? (
        <p className="text-xs text-[var(--text-muted)]">
          None: every service is below 85% utilisation.
        </p>
      ) : (
        <ul className="space-y-0.5" data-testid="bottlenecks">
          {rows.map((r) => (
            <li key={r.nodeId}>
              <button
                type="button"
                onClick={() => {
                  board.getState().setSelection([r.nodeId]);
                  sim.getState().requestFocus(r.nodeId);
                }}
                className="flex w-full items-center gap-2 rounded-md px-2 py-1 text-left text-xs hover:bg-[var(--bg-surface)] focus-visible:outline-2 focus-visible:outline-[var(--accent)] transition-colors duration-150 cursor-pointer"
                title={`Select and focus on the canvas.\nUtilisation: ${r.formula}`}
              >
                <span
                  aria-hidden
                  className={`h-2 w-2 shrink-0 rounded-full ${utilizationLevel(r.utilization) === 'hot' ? 'bg-[var(--status-danger)]' : 'bg-[var(--status-warn)]'}`}
                />
                <span className="min-w-0 flex-1 truncate font-medium text-[var(--text-primary)]">{r.label}</span>
                <span className="tabular-nums text-[var(--text-muted)]">
                  {formatPercent(r.utilization)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const SEVERITY_STYLE: Record<Finding['severity'], string> = {
  info: 'text-slate-500 dark:text-slate-400',
  warning: 'text-amber-700 dark:text-amber-300',
  error: 'text-red-700 dark:text-red-300',
  critical: 'text-red-700 dark:text-red-300 font-semibold',
};

function Findings({ findings }: { findings: readonly Finding[] }) {
  if (findings.length === 0) return null;
  return (
    <div>
      <h3 className="mb-1 text-[11px] font-semibold text-[var(--text-primary)]">
        Simulation notes
      </h3>
      <ul className="space-y-0.5 text-xs">
        {findings.map((f, i) => (
          <li key={`${f.ruleId}-${i}`} className={SEVERITY_STYLE[f.severity]} title={f.message}>
            <span className="capitalize">{f.severity}</span>: {f.title}
          </li>
        ))}
      </ul>
    </div>
  );
}

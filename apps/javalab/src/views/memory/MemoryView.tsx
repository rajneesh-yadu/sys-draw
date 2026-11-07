/**
 * Memory view: stack frames per thread (left) and the heap (right), with an arrow for every
 * reference. Bands for static fields and the String pool; objects nothing reaches are greyed.
 * Hovering a value or an object highlights its arrows. Collections with a renderer (J12) are drawn
 * by it (buckets, backing arrays, trees); "Raw fields" shows their real fields instead.
 */
import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { ExecState } from '@/trace';
import { CollectionBox, CollectionEnvContext, previous, type CollectionEnv } from '../collections';
import { objectPreview, primitiveText, shortClass } from '../format';
import { memoryModel, type Cell, type ObjectView, type ThreadView } from './model';

interface Point {
  x: number;
  y: number;
}
type Ends = Record<string, { from: Point; to: Point }>;

const arrowKey = (from: string, to: string) => `${from}->${to}`;

export function MemoryView({ exec, prev }: { exec: ExecState; prev?: ExecState | null }) {
  const [rawAll, setRawAll] = useState(false);
  const [rawIds, setRawIds] = useState<ReadonlySet<string>>(() => new Set());
  const model = useMemo(
    () => memoryModel(exec, { raw: rawAll ? 'all' : rawIds }),
    [exec, rawAll, rawIds],
  );
  const [hover, setHover] = useState<string | null>(null);
  const env = useMemo<CollectionEnv>(
    () => ({ heap: exec.heap, arrows: true, onHover: setHover, stamp: exec.index }),
    [exec],
  );
  const hasCollections = model.heap.some((o) => o.collection) || rawAll || rawIds.size > 0;
  const toggleRaw = (id: string) =>
    setRawIds((cur) => {
      const next = new Set(cur);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const box = useRef<HTMLDivElement>(null);
  const [ends, setEnds] = useState<Ends>({});

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => {
      const base = el.getBoundingClientRect();
      const at = (r: DOMRect, side: 'right' | 'left'): Point => ({
        x: (side === 'right' ? r.right : r.left) - base.left + el.scrollLeft,
        y: r.top + r.height / 2 - base.top + el.scrollTop,
      });
      const next: Ends = {};
      for (const a of model.arrows) {
        const src = el.querySelector(`[data-anchor="${CSS.escape(a.from)}"]`);
        const dst = el.querySelector(`[data-heap-id="${CSS.escape(a.to)}"]`);
        if (!src || !dst) continue;
        const s = at(src.getBoundingClientRect(), 'right');
        const r = dst.getBoundingClientRect();
        // enter the target from the side facing the source
        const t = at(r, s.x <= r.left - base.left + el.scrollLeft ? 'left' : 'right');
        next[arrowKey(a.from, a.to)] = {
          from: s,
          to: { x: t.x, y: Math.min(t.y, r.top - base.top + el.scrollTop + 12) },
        };
      }
      setEnds(next);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [model]);

  const hot = (from: string, to: string) => hover !== null && (hover === from || hover === to);
  const targetOfHover = hover === null ? undefined : model.arrows.find((a) => a.from === hover)?.to;

  return (
    <div
      ref={box}
      data-testid="memory-view"
      className="relative flex min-h-full gap-10 font-mono text-[11px] text-slate-700 dark:text-slate-200"
      onMouseLeave={() => setHover(null)}
    >
      <div className="flex w-64 shrink-0 flex-col gap-3" aria-label="Stack">
        <Heading>Stack</Heading>
        {model.threads.map((t) => (
          <ThreadColumn
            key={t.id}
            thread={t}
            single={model.threads.length === 1}
            onHover={setHover}
          />
        ))}
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-3" aria-label="Heap">
        {model.statics.length > 0 && (
          <Band label="Static fields" testId="band-statics">
            {model.statics.map((o) => (
              <ObjectBox
                key={o.id}
                o={o}
                title={`${shortClass(o.object.cls)} (static)`}
                hot={targetOfHover === o.id}
                onHover={setHover}
              />
            ))}
          </Band>
        )}
        <Band
          label="Heap"
          testId="band-heap"
          action={
            hasCollections && (
              <label className="flex items-center gap-1 font-sans text-[10px] font-normal normal-case tracking-normal text-slate-500">
                <input
                  type="checkbox"
                  checked={rawAll}
                  onChange={(e) => {
                    setRawAll(e.target.checked);
                    setRawIds(new Set());
                  }}
                />
                Raw fields
              </label>
            )
          }
        >
          {model.heap.length === 0 && <p className="text-slate-500 dark:text-slate-400">Empty</p>}
          <CollectionEnvContext.Provider value={env}>
            {model.heap.map((o) =>
              o.collection ? (
                <CollectionFrame key={o.id} o={o} hot={targetOfHover === o.id} onHover={setHover}>
                  <CollectionBox
                    rc={o.collection}
                    prev={prev ? previous(prev, o.id) : null}
                    onRaw={() => toggleRaw(o.id)}
                  />
                </CollectionFrame>
              ) : (
                <ObjectBox
                  key={o.id}
                  o={o}
                  hot={targetOfHover === o.id}
                  onHover={setHover}
                  onDrawn={!rawAll && rawIds.has(o.id) ? () => toggleRaw(o.id) : undefined}
                />
              ),
            )}
          </CollectionEnvContext.Provider>
        </Band>
        {model.pool.length > 0 && (
          <Band label="String pool" testId="band-pool">
            {model.pool.map((o) => (
              <ObjectBox key={o.id} o={o} hot={targetOfHover === o.id} onHover={setHover} />
            ))}
          </Band>
        )}
        {exec.collectable.size > 0 && (
          <p className="font-sans text-[10px] text-slate-500 dark:text-slate-400">
            Greyed objects are unreachable from any frame or static field (collectable). This shows
            reachability, not when the JVM&apos;s garbage collector actually runs.
            {model.hiddenGarbage > 0 &&
              ` ${model.hiddenGarbage} collectable collection internals (replaced nodes or tables) are hidden; Raw fields shows them.`}
          </p>
        )}
      </div>

      <svg
        aria-hidden
        className="pointer-events-none absolute left-0 top-0 h-full w-full overflow-visible"
        data-testid="memory-arrows"
      >
        <defs>
          <marker
            id="mem-arrow"
            viewBox="0 0 8 8"
            refX="7"
            refY="4"
            markerWidth="7"
            markerHeight="7"
            orient="auto"
          >
            <path d="M0,0 L8,4 L0,8 z" className="fill-slate-400" />
          </marker>
          <marker
            id="mem-arrow-hot"
            viewBox="0 0 8 8"
            refX="7"
            refY="4"
            markerWidth="7"
            markerHeight="7"
            orient="auto"
          >
            <path d="M0,0 L8,4 L0,8 z" className="fill-indigo-500" />
          </marker>
        </defs>
        {model.arrows.map((a) => {
          const e = ends[arrowKey(a.from, a.to)] ?? { from: { x: 0, y: 0 }, to: { x: 0, y: 0 } };
          const h = hot(a.from, a.to);
          const dx = Math.max(30, Math.abs(e.to.x - e.from.x) / 2);
          const back = e.to.x < e.from.x;
          const d = `M${e.from.x},${e.from.y} C${e.from.x + dx},${e.from.y} ${back ? e.to.x + dx : e.to.x - dx},${e.to.y} ${e.to.x},${e.to.y}`;
          return (
            <path
              key={arrowKey(a.from, a.to)}
              d={d}
              data-from={a.from}
              data-to={a.to}
              data-highlighted={h}
              fill="none"
              strokeWidth={h ? 2 : 1.25}
              markerEnd={`url(#${h ? 'mem-arrow-hot' : 'mem-arrow'})`}
              className={
                h
                  ? 'stroke-indigo-500'
                  : exec.collectable.has(a.to)
                    ? 'stroke-slate-300 dark:stroke-slate-600'
                    : 'stroke-slate-400'
              }
            />
          );
        })}
      </svg>
    </div>
  );
}

function Heading({ children }: { children: ReactNode }) {
  return (
    <h3 className="font-sans text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
      {children}
    </h3>
  );
}

function Band({
  label,
  testId,
  action,
  children,
}: {
  label: string;
  testId: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={label}
      data-testid={testId}
      className="rounded border border-dashed border-slate-200 p-2 dark:border-slate-800"
    >
      <div className="flex items-center gap-2">
        <Heading>{label}</Heading>
        {action && <span className="ml-auto">{action}</span>}
      </div>
      <div className="mt-1 flex flex-wrap items-start gap-x-8 gap-y-3">{children}</div>
    </section>
  );
}

function ThreadColumn({
  thread,
  single,
  onHover,
}: {
  thread: ThreadView;
  single: boolean;
  onHover: (k: string | null) => void;
}) {
  return (
    <section
      aria-label={`Thread ${thread.name}`}
      data-testid={`thread-${thread.id}`}
      className="flex flex-col gap-1"
    >
      {(!single || thread.state !== 'RUNNABLE') && (
        <div
          className={`font-sans text-[10px] ${thread.deadlocked ? 'font-semibold text-red-700 dark:text-red-300' : 'text-slate-500'}`}
        >
          {thread.name} · {thread.state}
          {thread.current && !single && ' · current'}
          {thread.deadlocked && ' · deadlocked'}
        </div>
      )}
      {(thread.holds.length > 0 || thread.waitingOn) && (
        <div
          className="font-sans text-[10px] text-slate-500"
          data-testid={`thread-locks-${thread.id}`}
        >
          {thread.holds.length > 0 && (
            <div>holds {thread.holds.map((h) => h.label).join(', ')}</div>
          )}
          {thread.waitingOn && (
            <div
              className={thread.state === 'BLOCKED' ? 'text-orange-700 dark:text-orange-300' : ''}
            >
              {thread.state === 'BLOCKED' ? 'blocked on' : 'waiting on'} {thread.waitingOn.label}
            </div>
          )}
        </div>
      )}
      {thread.frames.length === 0 && (
        <p className="text-slate-500 dark:text-slate-400">No frames</p>
      )}
      {thread.frames.map((f) => (
        <div
          key={f.key}
          data-testid={`frame-${f.key}`}
          className={`rounded border ${f.top ? 'border-indigo-300 bg-indigo-50/60 dark:border-indigo-700 dark:bg-indigo-950/40' : 'border-slate-200 dark:border-slate-800'}`}
        >
          <div className="border-b border-inherit px-2 py-0.5 font-semibold">
            {shortClass(f.cls)}.{f.method === '<init>' ? shortClass(f.cls) : f.method}
            <span className="ml-1 font-normal text-slate-500 dark:text-slate-400">
              line {f.line}
            </span>
          </div>
          {f.cells.length === 0 && (
            <div className="px-2 py-0.5 text-slate-500 dark:text-slate-400">no locals</div>
          )}
          {f.cells.map((c) => (
            <CellRow key={c.key} cell={c} onHover={onHover} />
          ))}
        </div>
      ))}
    </section>
  );
}

/** Which threads use this object as a lock right now (J13). */
function MonitorBadge({ m }: { m: NonNullable<ObjectView['monitor']> }) {
  const parts = [
    m.owner !== undefined ? `locked by ${m.owner}` : 'unlocked',
    ...(m.blocked.length ? [`blocked: ${m.blocked.join(', ')}`] : []),
    ...(m.waiting.length ? [`waiting: ${m.waiting.join(', ')}`] : []),
  ];
  return (
    <span
      data-testid="monitor-badge"
      title={parts.join(' · ')}
      className={`rounded px-1 font-sans text-[10px] ${m.blocked.length ? 'bg-orange-100 text-orange-800 dark:bg-orange-950 dark:text-orange-200' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'}`}
    >
      🔒 {parts.join(' · ')}
    </span>
  );
}

function CellRow({ cell, onHover }: { cell: Cell; onHover: (k: string | null) => void }) {
  const text = primitiveText(cell.value);
  return (
    <div
      data-cell-key={cell.key}
      className="flex items-center gap-2 px-2 py-0.5 hover:bg-slate-100 dark:hover:bg-slate-800"
      onMouseEnter={() => onHover(cell.value.k === 'ref' ? cell.key : null)}
    >
      <span className="text-slate-500" title={cell.type}>
        {cell.label}
      </span>
      <span className="ml-auto flex items-center">
        {text !== null ? (
          <span
            className={cell.value.k === 'null' ? 'italic text-slate-500 dark:text-slate-400' : ''}
          >
            {text}
          </span>
        ) : (
          <span
            data-anchor={cell.key}
            title={cell.value.k === 'ref' ? cell.value.id : undefined}
            className="inline-block h-2 w-2 rounded-full bg-indigo-500"
          />
        )}
      </span>
    </div>
  );
}

/** The outer box of a drawn collection (arrow target, greyed when collectable). */
function CollectionFrame({
  o,
  hot,
  onHover,
  children,
}: {
  o: ObjectView;
  hot: boolean;
  onHover: (k: string | null) => void;
  children: ReactNode;
}) {
  return (
    <div
      data-heap-id={o.id}
      data-collectable={o.collectable}
      onMouseEnter={() => onHover(o.id)}
      className={`max-w-full overflow-x-auto rounded border bg-white dark:bg-slate-900 ${hot ? 'ring-2 ring-indigo-400' : ''} ${
        o.collectable
          ? 'border-dashed border-slate-300 opacity-40 dark:border-slate-700'
          : 'border-slate-300 dark:border-slate-700'
      }`}
    >
      {children}
      {o.collectable && (
        <div className="px-2 pb-0.5 font-sans text-[9px] text-slate-500 dark:text-slate-400">
          collectable
        </div>
      )}
    </div>
  );
}

function ObjectBox({
  o,
  title,
  hot,
  onHover,
  onDrawn,
}: {
  o: ObjectView;
  title?: string;
  hot: boolean;
  onHover: (k: string | null) => void;
  /** A collection shown raw on request: button back to its renderer. */
  onDrawn?: (() => void) | undefined;
}) {
  const kind = o.object.kind;
  return (
    <div
      data-heap-id={o.id}
      data-collectable={o.collectable}
      onMouseEnter={() => onHover(o.id)}
      className={`min-w-28 rounded border bg-white dark:bg-slate-900 ${hot ? 'ring-2 ring-indigo-400' : ''} ${
        o.collectable
          ? 'border-dashed border-slate-300 opacity-40 dark:border-slate-700'
          : 'border-slate-300 dark:border-slate-700'
      }`}
    >
      <div className="flex items-baseline gap-2 border-b border-inherit px-2 py-0.5">
        <span className="font-semibold">{title ?? shortClass(o.object.cls)}</span>
        <span className="ml-auto text-[10px] text-slate-500 dark:text-slate-400">{o.id}</span>
        {o.monitor && <MonitorBadge m={o.monitor} />}
        {onDrawn && (
          <button
            type="button"
            onClick={onDrawn}
            className="rounded px-1 font-sans text-[10px] text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            drawn
          </button>
        )}
      </div>
      {kind === 'string' && (
        <div className="px-2 py-0.5 text-emerald-700 dark:text-emerald-400">
          {objectPreview(o.object)}
        </div>
      )}
      {kind === 'lambda' && <div className="px-2 py-0.5 text-slate-500">λ</div>}
      {kind === 'array' ? (
        o.cells.length === 0 ? (
          <div className="px-2 py-0.5 text-slate-500 dark:text-slate-400">length 0</div>
        ) : (
          <div className="flex">
            {o.cells.map((c) => (
              <div
                key={c.key}
                className="flex flex-col items-center border-r border-slate-200 px-2 py-0.5 last:border-r-0 dark:border-slate-700"
              >
                <span className="text-[9px] text-slate-500 dark:text-slate-400">{c.label}</span>
                <ElementValue cell={c} onHover={onHover} />
              </div>
            ))}
          </div>
        )
      ) : (
        o.cells.map((c) => <CellRow key={c.key} cell={c} onHover={onHover} />)
      )}
      {o.collectable && (
        <div className="px-2 pb-0.5 font-sans text-[9px] text-slate-500 dark:text-slate-400">
          collectable
        </div>
      )}
    </div>
  );
}

function ElementValue({ cell, onHover }: { cell: Cell; onHover: (k: string | null) => void }) {
  const text = primitiveText(cell.value);
  return text !== null ? (
    <span data-cell-key={cell.key}>{text}</span>
  ) : (
    <span data-cell-key={cell.key} onMouseEnter={() => onHover(cell.key)}>
      <span data-anchor={cell.key} className="inline-block h-2 w-2 rounded-full bg-indigo-500" />
    </span>
  );
}

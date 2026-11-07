/** Building blocks shared by the collection renderers: value chips, notes and the tree diagram. */
import type { ReactNode } from 'react';
import { shortClass } from '../format';
import { inlineText, type Slot, type TreeLayout } from './common';
import { CHANGED, useEnv } from './env';

/** A key, value or element: written in place, or an anchor dot for an arrow. */
export function ValueChip({ slot, changed }: { slot: Slot; changed?: boolean }) {
  const { heap, arrows, onHover, stamp } = useEnv();
  const text = inlineText(heap, slot.value);
  const cls = `rounded px-0.5 ${changed ? CHANGED : ''}`;
  const k = changed ? `${slot.key}@${stamp}` : slot.key;
  if (text !== null) {
    return (
      <span
        key={k}
        data-cell-key={slot.key}
        data-changed={changed || undefined}
        className={`${cls} ${slot.value.k === 'null' ? 'italic text-slate-500' : ''} ${
          slot.value.k === 'ref' && heap.get(slot.value.id)?.kind === 'string'
            ? 'text-emerald-700 dark:text-emerald-400'
            : ''
        }`}
      >
        {text}
      </span>
    );
  }
  const id = slot.value.k === 'ref' ? slot.value.id : '';
  const target = heap.get(id);
  return (
    <span
      key={k}
      data-cell-key={slot.key}
      data-changed={changed || undefined}
      className={`${cls} inline-flex items-center gap-1`}
      title={target ? `${shortClass(target.cls)} ${id}` : id}
      onMouseEnter={() => onHover?.(slot.key)}
    >
      {arrows ? (
        <span data-anchor={slot.key} className="inline-block h-2 w-2 rounded-full bg-indigo-500" />
      ) : (
        <span className="text-indigo-600 dark:text-indigo-400">
          {target ? shortClass(target.cls) : 'ref'}{' '}
          <span className="text-slate-500 dark:text-slate-400">{id}</span>
        </span>
      )}
    </span>
  );
}

export function Note({
  children,
  tone = 'info',
}: {
  children: ReactNode;
  tone?: 'info' | 'event';
}) {
  return (
    <p
      role={tone === 'event' ? 'status' : undefined}
      className={`font-sans text-[10px] ${
        tone === 'event'
          ? 'rounded bg-amber-100 px-1.5 py-0.5 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200'
          : 'text-slate-500'
      }`}
    >
      {children}
    </p>
  );
}

export function Stat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <span className="whitespace-nowrap">
      <span className="text-slate-500 dark:text-slate-400">{label}</span> {value}
    </span>
  );
}

const NODE_W = 72;
const NODE_H = 52;

/**
 * A binary tree: nodes at (in-order rank, depth), edges as SVG lines. `colored` draws red-black
 * colours (TreeMap, tree bins); otherwise plain nodes (heap).
 */
export function TreeDiagram({
  tree,
  colored,
  changed,
  label,
}: {
  tree: TreeLayout;
  colored: boolean;
  changed: ReadonlySet<string>;
  label: string;
}) {
  if (tree.nodes.length === 0) return <Note>Empty tree.</Note>;
  const width = (Math.max(...tree.nodes.map((n) => n.x)) + 1) * NODE_W;
  const height = tree.height * NODE_H;
  const pos = new Map(tree.nodes.map((n) => [n.id, n]));
  const center = (id: string) => {
    const n = pos.get(id)!;
    return { x: n.x * NODE_W + NODE_W / 2, y: n.depth * NODE_H + 14 };
  };
  return (
    <div role="group" aria-label={label} className="relative" style={{ width, height }}>
      <svg aria-hidden className="absolute left-0 top-0" width={width} height={height}>
        {tree.edges.map((e) => {
          const a = center(e.from);
          const b = center(e.to);
          return (
            <line
              key={`${e.from}-${e.to}`}
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              className="stroke-slate-300 dark:stroke-slate-600"
            />
          );
        })}
      </svg>
      {tree.nodes.map((n) => {
        const isChanged =
          changed.has(n.key.key) || (n.value !== undefined && changed.has(n.value.key));
        return (
          <div
            key={n.id}
            data-tree-node={n.id}
            data-color={colored ? (n.red ? 'red' : 'black') : undefined}
            className="absolute flex flex-col items-center"
            style={{ left: n.x * NODE_W, top: n.depth * NODE_H, width: NODE_W }}
          >
            <span
              className={`max-w-full truncate rounded-full border-2 px-1.5 py-0.5 ${
                !colored
                  ? 'border-slate-400 bg-white dark:bg-slate-900'
                  : n.red
                    ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/50'
                    : 'border-slate-800 bg-slate-100 dark:border-slate-300 dark:bg-slate-800'
              }`}
            >
              <ValueChip slot={n.key} changed={isChanged} />
            </span>
            {n.value && (
              <span className="max-w-full truncate text-[10px] text-slate-500">
                <ValueChip slot={n.value} />
              </span>
            )}
            {n.note && (
              <span className="text-[9px] text-slate-500 dark:text-slate-400">{n.note}</span>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** A row of array slots with index labels. Unused slots are dashed. */
export function ArrayRow({
  slots,
  changed,
  marks,
  label,
}: {
  slots: readonly { index: number; slot: Slot; used: boolean }[];
  changed: ReadonlySet<string>;
  marks?: (index: number) => string | null;
  label: string;
}) {
  return (
    <div role="list" aria-label={label} className="flex flex-wrap">
      {slots.map((s) => {
        const mark = marks?.(s.index) ?? null;
        return (
          <div
            role="listitem"
            key={s.index}
            data-slot={s.index}
            data-used={s.used}
            className={`flex min-w-8 flex-col items-center border px-1 py-0.5 ${
              s.used
                ? 'border-slate-300 dark:border-slate-600'
                : 'border-dashed border-slate-200 text-slate-300 dark:border-slate-800 dark:text-slate-600'
            } ${mark ? 'border-indigo-400' : ''}`}
          >
            <span className="text-[9px] text-slate-500 dark:text-slate-400">{s.index}</span>
            {s.used ? (
              <ValueChip slot={s.slot} changed={changed.has(s.slot.key)} />
            ) : (
              <span>·</span>
            )}
            {mark && <span className="font-sans text-[9px] text-indigo-500">{mark}</span>}
          </div>
        );
      })}
    </div>
  );
}

/**
 * The renderer components named by `renderer.*` registry entries (`component`). Each draws one
 * model from render.ts; CollectionBox picks the component and adds the header.
 */
import { treeifyNote, type HashBucket, type HashModel } from './hash';
import type { ArrayDequeModel, ArrayListModel, LinkedListModel } from './lists';
import { ArrayRow, Note, Stat, TreeDiagram, ValueChip } from './parts';
import type { CollectionChange, CollectionModel } from './render';
import type { PriorityQueueModel, TreeMapModel } from './trees';

export interface RendererProps<M extends CollectionModel = CollectionModel> {
  model: M;
  change: CollectionChange;
}

// ---------- Hash tables ----------

const MAX_STRIP = 256;

function HashTable({ model: m, change }: RendererProps<HashModel>) {
  const filled = new Map(m.buckets.map((b) => [b.index, b]));
  const set = m.variant === 'hashset';
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap gap-x-3 font-sans text-[10px]">
        <Stat label="size" value={m.size} />
        <Stat label="buckets" value={m.capacity === 0 ? 'none yet' : m.capacity} />
        {m.threshold !== undefined && m.capacity > 0 && (
          <Stat
            label="resize at"
            value={`size > ${m.threshold} (${m.capacity} × ${m.loadFactor})`}
          />
        )}
        {m.sizeCtl !== undefined && <Stat label="sizeCtl" value={sizeCtlText(m)} />}
        {m.counterCells !== undefined && m.counterCells.length > 0 && (
          <Stat
            label="count"
            value={`baseCount ${m.baseCount} + cells [${m.counterCells.join(', ')}]`}
          />
        )}
      </div>
      {m.capacity === 0 && (
        <Note>
          No table yet: the first put allocates it
          {m.threshold ? ` (${m.threshold} buckets)` : ' (16 buckets)'}.
        </Note>
      )}
      {m.capacity > 0 && m.capacity <= MAX_STRIP && (
        <div aria-label="Bucket table" className="flex flex-wrap" data-testid="bucket-strip">
          {Array.from({ length: m.capacity }, (_, i) => {
            const b = filled.get(i);
            return (
              <span
                key={i}
                title={b ? `bucket ${i}: ${b.entries.length} ${b.kind}` : `bucket ${i}: empty`}
                data-bucket={i}
                data-kind={b?.kind ?? 'empty'}
                className={`h-3.5 w-3.5 border border-white text-center text-[8px] leading-3 dark:border-slate-900 ${
                  !b
                    ? 'bg-slate-100 dark:bg-slate-800'
                    : b.kind === 'tree'
                      ? 'bg-emerald-500 text-white'
                      : b.kind === 'moved'
                        ? 'bg-violet-400 text-white'
                        : 'bg-indigo-400 text-white'
                }`}
              >
                {b && b.entries.length > 1 ? b.entries.length : ''}
              </span>
            );
          })}
        </div>
      )}
      {m.truncated && <Note>The runner sent only the first part of a large table.</Note>}
      {m.nextCapacity !== undefined && (
        <Note tone="event">
          Resize in progress: bins are being moved into a table of {m.nextCapacity}; moved bins hold
          a forwarding node.
        </Note>
      )}
      <div className="flex flex-col gap-1">
        {m.buckets.map((b) => (
          <BucketRow key={b.index} m={m} b={b} set={set} change={change} />
        ))}
      </div>
    </div>
  );
}

function sizeCtlText(m: HashModel): string {
  const c = m.sizeCtl ?? 0;
  if (c === -1) return '-1 (initialising)';
  if (c < -1) return `${c} (resizing)`;
  return m.capacity === 0 ? `${c} (initial capacity)` : `${c} (next resize)`;
}

function BucketRow({
  m,
  b,
  set,
  change,
}: {
  m: HashModel;
  b: HashBucket;
  set: boolean;
  change: CollectionChange;
}) {
  const note = treeifyNote(m, b);
  return (
    <div data-testid={`bucket-${b.index}`} data-kind={b.kind} className="flex flex-col gap-0.5">
      <div className="flex items-start gap-2">
        <span className="w-8 shrink-0 text-right text-slate-500 dark:text-slate-400">
          [{b.index}]
        </span>
        {b.kind === 'moved' ? (
          <span className="text-violet-600">moved → new table</span>
        ) : b.kind === 'reserved' ? (
          <span className="text-slate-500 dark:text-slate-400">
            reserved (computeIfAbsent in progress)
          </span>
        ) : b.kind === 'tree' && b.tree ? (
          <div className="overflow-x-auto">
            <TreeDiagram
              tree={b.tree}
              colored
              changed={change.changed}
              label={`Tree bin ${b.index}`}
            />
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-y-1" aria-label={`Chain ${b.index}`}>
            {b.entries.map((e, i) => {
              const was = change.movedFrom.get(e.node);
              return (
                <span key={e.node} className="flex items-center">
                  {i > 0 && <span className="px-1 text-slate-500 dark:text-slate-400">→</span>}
                  <span
                    data-node={e.node}
                    className="flex items-center gap-1 rounded border border-slate-300 px-1 dark:border-slate-600"
                    title={`hash ${e.hash} → ${e.hash} & ${m.capacity - 1} = ${b.index}`}
                  >
                    <ValueChip slot={e.key} changed={change.changed.has(e.key.key)} />
                    {!set && e.value && (
                      <>
                        <span className="text-slate-500 dark:text-slate-400">=</span>
                        <ValueChip slot={e.value} changed={change.changed.has(e.value.key)} />
                      </>
                    )}
                    {was !== undefined && (
                      <span className="font-sans text-[9px] text-amber-600">was [{was}]</span>
                    )}
                  </span>
                </span>
              );
            })}
          </div>
        )}
      </div>
      {note && (
        <div className="pl-10">
          <Note>{note}</Note>
        </div>
      )}
    </div>
  );
}

export const HashMapRenderer = HashTable;
export const HashSetRenderer = HashTable;
export const ConcurrentHashMapRenderer = HashTable;

// ---------- Arrays and lists ----------

export function ArrayListRenderer({ model: m, change }: RendererProps<ArrayListModel>) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap gap-x-3 font-sans text-[10px]">
        <Stat label="size" value={m.size} />
        <Stat label="capacity" value={m.capacity} />
      </div>
      {m.capacity === 0 ? (
        <Note>Empty shared array: the first add allocates 10 slots.</Note>
      ) : (
        <ArrayRow slots={m.slots} changed={change.changed} label="Backing array" />
      )}
      {m.truncated && <Note>The runner sent only the first {m.slots.length} slots.</Note>}
    </div>
  );
}

export function LinkedListRenderer({ model: m, change }: RendererProps<LinkedListModel>) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="font-sans text-[10px]">
        <Stat label="size" value={m.size} />
      </div>
      <div role="list" aria-label="Nodes" className="flex flex-wrap items-center gap-y-1">
        <span className="pr-1 italic text-slate-500 dark:text-slate-400">null</span>
        {m.nodes.map((n) => (
          <span key={n.id} role="listitem" className="flex items-center">
            <span className="px-1 text-slate-500 dark:text-slate-400" title="prev / next">
              ⇄
            </span>
            <span
              data-node={n.id}
              className="flex flex-col items-center rounded border border-slate-300 px-1.5 dark:border-slate-600"
            >
              <span className="font-sans text-[9px] text-slate-500 dark:text-slate-400">
                {n.id === m.firstId ? 'first' : ''}
                {n.id === m.firstId && n.id === m.lastId ? ' · ' : ''}
                {n.id === m.lastId ? 'last' : ''}
              </span>
              <ValueChip slot={n.item} changed={change.changed.has(n.item.key)} />
            </span>
          </span>
        ))}
        <span className="px-1 text-slate-500 dark:text-slate-400">⇄</span>
        <span className="italic text-slate-500 dark:text-slate-400">null</span>
      </div>
      {m.cut && <Note>Only the first {m.nodes.length} nodes were sent by the runner.</Note>}
    </div>
  );
}

const RING_MAX = 48;

export function ArrayDequeRenderer({ model: m, change }: RendererProps<ArrayDequeModel>) {
  const mark = (i: number) =>
    i === m.head && i === m.tail
      ? 'head·tail'
      : i === m.head
        ? 'head'
        : i === m.tail
          ? 'tail'
          : null;
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap gap-x-3 font-sans text-[10px]">
        <Stat label="size" value={m.size} />
        <Stat label="slots" value={m.capacity} />
        <Stat label="head" value={m.head} />
        <Stat label="tail" value={m.tail} />
      </div>
      {m.capacity > 0 && m.capacity <= RING_MAX && !m.truncated ? (
        <Ring m={m} change={change} mark={mark} />
      ) : (
        <ArrayRow slots={m.slots} changed={change.changed} marks={mark} label="Circular array" />
      )}
      <Note>
        addFirst moves head back one slot (wrapping to the end), addLast writes at tail and moves it
        on. One slot always stays free, so head = tail means empty.
      </Note>
    </div>
  );
}

function Ring({
  m,
  change,
  mark,
}: {
  m: ArrayDequeModel;
  change: CollectionChange;
  mark: (i: number) => string | null;
}) {
  const slot = 40;
  const r = Math.max(56, (m.capacity * (slot + 4)) / (2 * Math.PI));
  const size = 2 * r + slot + 24;
  return (
    <div role="list" aria-label="Ring" className="relative" style={{ width: size, height: size }}>
      <div className="absolute inset-0 flex items-center justify-center font-sans text-[10px] text-slate-500">
        {m.size} of {m.capacity - 1} usable
      </div>
      {m.slots.map((s) => {
        const a = (2 * Math.PI * s.index) / m.capacity - Math.PI / 2;
        const label = mark(s.index);
        return (
          <div
            role="listitem"
            key={s.index}
            data-slot={s.index}
            data-used={s.used}
            className={`absolute flex flex-col items-center justify-center rounded border text-center ${
              s.used
                ? 'border-slate-400 bg-white dark:bg-slate-900'
                : 'border-dashed border-slate-200 text-slate-300 dark:border-slate-800'
            } ${label ? 'ring-1 ring-indigo-400' : ''}`}
            style={{
              width: slot,
              height: slot,
              left: size / 2 + r * Math.cos(a) - slot / 2,
              top: size / 2 + r * Math.sin(a) - slot / 2,
            }}
          >
            <span className="text-[8px] text-slate-500 dark:text-slate-400">{s.index}</span>
            {s.used ? (
              <ValueChip slot={s.slot} changed={change.changed.has(s.slot.key)} />
            ) : (
              <span>·</span>
            )}
            {label && (
              <span className="font-sans text-[8px] leading-none text-indigo-500">{label}</span>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ---------- Trees ----------

export function TreeMapRenderer({ model: m, change }: RendererProps<TreeMapModel>) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap gap-x-3 font-sans text-[10px]">
        <Stat label="size" value={m.size} />
        <Stat label="height" value={m.tree.height} />
        <Stat
          label="order"
          value={m.comparator ? <ValueChip slot={m.comparator} /> : 'natural (compareTo)'}
        />
      </div>
      <div className="overflow-x-auto">
        <TreeDiagram tree={m.tree} colored changed={change.changed} label="Red-black tree" />
      </div>
      {m.tree.cut && <Note>Part of the tree was not sent by the runner.</Note>}
      <Note>
        Sorted left to right. No red node has a red child, and every path down has the same number
        of black nodes, so the height stays O(log n).
      </Note>
    </div>
  );
}

export function PriorityQueueRenderer({ model: m, change }: RendererProps<PriorityQueueModel>) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap gap-x-3 font-sans text-[10px]">
        <Stat label="size" value={m.size} />
        <Stat label="capacity" value={m.capacity} />
        <Stat
          label="order"
          value={m.comparator ? <ValueChip slot={m.comparator} /> : 'natural (min first)'}
        />
      </div>
      <div className="overflow-x-auto">
        <TreeDiagram
          tree={m.tree}
          colored={false}
          changed={change.changed}
          label="Heap as a tree"
        />
      </div>
      <ArrayRow slots={m.slots} changed={change.changed} label="Heap array" />
      <Note>The tree is the array: children of [i] are [2i+1] and [2i+2]; the head is [0].</Note>
    </div>
  );
}

/**
 * Bottom drawer: execution and review views. With a trace open on the active board, the player
 * bar sits on top and the Memory, Sequence (J11), Collections (J12), Threads (J13) and Console tabs
 * show the current step (J08). The Threads tab also offers recorded concurrency examples. Tests shows the
 * latest JUnit results (J10). Findings shows the design review of the board's code (J14).
 */
import { SAMPLE_BOARD_NAME, SAMPLE_TRACE } from './sample-trace';
import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import {
  CollectionsView,
  ConsoleView,
  MemoryView,
  PlayerBar,
  SequenceView,
  TestsView,
  THREAD_EXAMPLES,
  ThreadsView,
  loadThreadExample,
  usePlayer,
  type ThreadExampleId,
} from '@/views';
import { stateAt, type TracePlayer } from '@/trace';
import type { DrawerTab } from '../prefs';
import { moveTab } from './layout';
import { FindingsPanel } from './FindingsPanel';
import {
  activeBoard,
  codeChangedSince,
  isBusy,
  useBoardRun,
  useStartRun,
  useBoardPlayer,
  useBoardModel,
  useBoardReview,
  useCodeLinks,
  useTraceSessionsStore,
  useWorkspace,
  useWorkspaceStore,
} from '../workspace';

const TABS: Record<DrawerTab, { label: string; empty: string }> = {
  memory: { label: 'Memory', empty: 'Stack frames and heap objects of the current step.' },
  sequence: { label: 'Sequence', empty: 'Sequence diagram of every call in the trace.' },
  collections: {
    label: 'Collections',
    empty: 'HashMap buckets, ArrayList capacity, TreeMap trees… of the current step.',
  },
  threads: {
    label: 'Threads',
    empty: 'One lane per thread over time: states, locks held and waited for, deadlocks.',
  },
  console: { label: 'Console', empty: 'Program output up to the current step.' },
  tests: {
    label: 'Tests',
    empty:
      'No test results yet. Add a JUnit 5 test class (a file ending in Test.java) and press Test.',
  },
  findings: { label: 'Findings', empty: 'Design review: SOLID and OOP findings.' },
};

export function BottomDrawer({
  open,
  tab,
  order,
  onReorder,
  onOpen,
  onTab,
  onError,
}: {
  open: boolean;
  tab: DrawerTab;
  /** Tab order (every tab once); dragging a tab or Mod+Shift+Left/Right changes it. */
  order: readonly DrawerTab[];
  onReorder: (order: DrawerTab[]) => void;
  onOpen: (open: boolean) => void;
  onTab: (tab: DrawerTab) => void;
  onError?: (message: string) => void;
}) {
  const board = useWorkspace(activeBoard);
  const store = useWorkspaceStore();
  const sessions = useTraceSessionsStore();
  const player = useBoardPlayer(board.id);
  const stale = player !== null && codeChangedSince(player.trace, board.files);
  const run = useBoardRun(board.id);
  const startRun = useStartRun((t) => {
    onTab(t);
    onOpen(true);
  });
  // Results of this session's run (with test methods, so they can be traced), else the saved ones.
  const testRows = run?.tests ?? board.lastTests;
  const review = useBoardReview();
  const typeCount = useBoardModel().types.length;
  const revealCode = useCodeLinks((l) => l.revealCode);
  const setOverlay = useCodeLinks((l) => l.setOverlay);
  const overlayKey = useCodeLinks((l) => (l.overlay?.boardId === board.id ? l.overlay.key : null));
  const worst = review.findings[0]?.severity;

  const tabs = useTabDrag(order, onReorder);

  const traceTab =
    tab === 'memory' ||
    tab === 'console' ||
    tab === 'sequence' ||
    tab === 'collections' ||
    tab === 'threads';
  const openSample = () => {
    const r = store.getState().createBoardFromFiles(SAMPLE_BOARD_NAME, SAMPLE_TRACE.files);
    if (!r.ok) {
      onError?.(r.reason);
      return;
    }
    sessions.getState().open(store.getState().activeBoardId, SAMPLE_TRACE);
    onTab(traceTab ? tab : 'memory');
    onOpen(true);
  };

  const openExample = async (id: ThreadExampleId) => {
    const ex = THREAD_EXAMPLES.find((e) => e.id === id)!;
    let trace;
    try {
      trace = await loadThreadExample(id);
    } catch (e) {
      onError?.(e instanceof Error ? e.message : String(e));
      return;
    }
    const r = store.getState().createBoardFromFiles(ex.title, trace.files);
    if (!r.ok) {
      onError?.(r.reason);
      return;
    }
    sessions.getState().open(store.getState().activeBoardId, trace);
    onTab('threads');
    onOpen(true);
  };

  return (
    <section
      aria-label="Bottom drawer"
      data-testid="bottom-drawer"
      data-open={open}
      className="flex shrink-0 flex-col border-t border-slate-200 dark:border-slate-800"
    >
      <div className="flex items-center gap-1 px-2 py-1">
        <div
          role="tablist"
          aria-label="Views"
          data-testid="drawer-tabs"
          ref={tabs.listRef}
          className="flex select-none gap-1"
        >
          {tabs.shown.map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              data-drawer-tab={t}
              ref={tabs.register(t)}
              onFocus={tabs.onFocus(t)}
              onPointerDown={tabs.onPointerDown(t)}
              onPointerMove={tabs.onPointerMove}
              onPointerUp={tabs.onPointerUp}
              onPointerCancel={tabs.onPointerCancel}
              onClickCapture={tabs.onClickCapture}
              onDragStart={(e) => e.preventDefault()}
              aria-selected={open && t === tab}
              onClick={() => {
                onTab(t);
                onOpen(true);
              }}
              className={`min-h-6 touch-none rounded px-2 py-0.5 text-xs ${
                tabs.dragging === t ? 'cursor-grabbing opacity-70 ring-1 ring-indigo-400' : ''
              } ${
                open && t === tab
                  ? 'bg-slate-200 font-medium dark:bg-slate-800'
                  : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-900'
              }`}
            >
              {TABS[t].label}
              {t === 'findings' && review.findings.length > 0 && (
                <span
                  data-testid="findings-count"
                  className={`ml-1 rounded-full px-1 text-[10px] text-white ${worst === 'error' ? 'bg-red-600' : worst === 'warn' ? 'bg-amber-500' : 'bg-sky-500'}`}
                >
                  {review.findings.length}
                </span>
              )}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="ml-auto rounded px-2 py-0.5 text-xs text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-900"
          aria-expanded={open}
          onClick={() => onOpen(!open)}
        >
          {open ? 'Hide' : 'Show'}
        </button>
      </div>
      {open && player && (
        <PlayerBar
          player={player}
          stale={stale}
          onClose={() => sessions.getState().close(board.id)}
        />
      )}
      {open && (
        <div
          role="tabpanel"
          aria-label={TABS[tab].label}
          className={`${(player && (tab === 'memory' || tab === 'sequence' || tab === 'collections' || tab === 'threads')) || (!player && tab === 'threads') || tab === 'findings' ? 'h-72' : 'h-36'} overflow-auto px-3 py-2 text-xs text-slate-500`}
        >
          {player && traceTab ? (
            <TraceTab player={player} tab={tab} />
          ) : tab === 'findings' ? (
            <FindingsPanel
              review={review}
              typeCount={typeCount}
              overlayKey={overlayKey}
              onReveal={(f) => revealCode(board.id, f.file, f.range)}
              onOverlay={(key) => setOverlay(board.id, key)}
            />
          ) : tab === 'tests' && testRows && testRows.length > 0 ? (
            <TestsView
              results={testRows}
              busy={isBusy(run)}
              onTrace={(ref) => startRun(board.id, 'trace', { traceTest: ref })}
            />
          ) : (
            <>
              <p>{TABS[tab].empty}</p>
              {traceTab && (
                <p className="mt-2">
                  No trace on this board yet. Press Trace to run your code step by step (needs the
                  local runner), or:{' '}
                  <button
                    type="button"
                    onClick={openSample}
                    className="rounded border border-slate-300 px-2 py-0.5 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    Open sample trace
                  </button>
                </p>
              )}
              {tab === 'threads' && (
                <div className="mt-2" data-testid="thread-examples">
                  <p>Or open a concurrency example (recorded, works without the runner):</p>
                  <ul className="mt-1 flex flex-col gap-1">
                    {THREAD_EXAMPLES.map((ex) => (
                      <li key={ex.id}>
                        <button
                          type="button"
                          onClick={() => void openExample(ex.id)}
                          className="rounded border border-slate-300 px-2 py-0.5 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                        >
                          {ex.title}
                        </button>{' '}
                        <span className="text-slate-500 dark:text-slate-400">{ex.summary}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}

function TraceTab({
  player,
  tab,
}: {
  player: TracePlayer;
  tab: 'memory' | 'console' | 'sequence' | 'collections' | 'threads';
}) {
  const snap = usePlayer(player)!;
  // the step before, for collection change highlights (resize, growth, new entries)
  const prev = useMemo(
    () => (snap.index > 0 ? stateAt(player.prepared, snap.index - 1) : null),
    [player, snap.index],
  );
  if (tab === 'memory') return <MemoryView exec={snap.exec} prev={prev} />;
  if (tab === 'collections') return <CollectionsView exec={snap.exec} prev={prev} />;
  if (tab === 'threads') {
    return <ThreadsView trace={player.trace} exec={snap.exec} onSeek={(i) => player.seek(i)} />;
  }
  if (tab === 'sequence') {
    return <SequenceView trace={player.trace} index={snap.index} onSeek={(i) => player.seek(i)} />;
  }
  return <ConsoleView trace={player.trace} exec={snap.exec} />;
}

/** Pixels the pointer must travel before a press on a tab becomes a drag (below it: a click). */
const DRAG_THRESHOLD = 5;

/**
 * Drag-to-reorder for the tab strip (J22). A press that moves less than DRAG_THRESHOLD is an
 * ordinary click; past it, the tab follows the pointer (the strip reorders live), the click that
 * ends the drag is swallowed (the tab is not activated) and text selection is suppressed.
 * The new order is saved on release.
 */
function useTabDrag(order: readonly DrawerTab[], onReorder: (order: DrawerTab[]) => void) {
  const listRef = useRef<HTMLDivElement>(null);
  const nodes = useRef(new Map<DrawerTab, HTMLButtonElement>());
  const press = useRef<{ tab: DrawerTab; x: number; active: boolean } | null>(null);
  const swallowClick = useRef(false);
  const [preview, setPreview] = useState<DrawerTab[] | null>(null);
  const [dragging, setDragging] = useState<DrawerTab | null>(null);
  const shown = preview ?? order;

  // Keep keyboard focus on a tab whose position changed (moving DOM nodes can drop it).
  const focused = useRef<DrawerTab | null>(null);
  useEffect(() => {
    const el = focused.current ? nodes.current.get(focused.current) : undefined;
    const active = document.activeElement;
    if (el && (active === null || active === document.body)) el.focus();
  }, [order]);

  /** Index the dragged tab should take for a pointer at `x`, from the other tabs' midpoints. */
  const indexAt = (tab: DrawerTab, x: number) => {
    let index = 0;
    for (const t of shown) {
      if (t === tab) continue;
      const r = nodes.current.get(t)?.getBoundingClientRect();
      if (r && x > r.left + r.width / 2) index++;
    }
    return index;
  };

  const finish = (commit: boolean) => {
    const p = press.current;
    press.current = null;
    if (p?.active) {
      swallowClick.current = true;
      // a click event, if the browser sends one, follows the pointerup at once; clear otherwise
      setTimeout(() => (swallowClick.current = false), 0);
      if (commit && preview && preview.join() !== order.join()) onReorder(preview);
    }
    setPreview(null);
    setDragging(null);
  };

  return {
    listRef,
    shown,
    dragging,
    register: (t: DrawerTab) => (el: HTMLButtonElement | null) => {
      if (el) nodes.current.set(t, el);
      else nodes.current.delete(t);
    },
    onFocus: (t: DrawerTab) => () => {
      focused.current = t;
    },
    onPointerDown: (t: DrawerTab) => (e: PointerEvent<HTMLButtonElement>) => {
      if (e.button !== 0) return;
      press.current = { tab: t, x: e.clientX, active: false };
    },
    onPointerMove: (e: PointerEvent<HTMLButtonElement>) => {
      const p = press.current;
      if (!p) return;
      if (!p.active) {
        if (Math.abs(e.clientX - p.x) < DRAG_THRESHOLD) return;
        p.active = true;
        e.currentTarget.setPointerCapture?.(e.pointerId);
        setDragging(p.tab);
        window.getSelection?.()?.removeAllRanges();
      }
      const next = moveTab(order, p.tab, indexAt(p.tab, e.clientX));
      setPreview((cur) => (cur && cur.join() === next.join() ? cur : next));
    },
    onPointerUp: (e: PointerEvent<HTMLButtonElement>) => {
      e.currentTarget.releasePointerCapture?.(e.pointerId);
      finish(true);
    },
    onPointerCancel: () => finish(false),
    onClickCapture: (e: { preventDefault(): void; stopPropagation(): void }) => {
      if (!swallowClick.current) return;
      swallowClick.current = false;
      e.preventDefault();
      e.stopPropagation();
    },
  };
}

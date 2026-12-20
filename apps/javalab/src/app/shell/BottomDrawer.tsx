/**
 * Bottom drawer: execution and review views. With a trace open on the active board, the player
 * bar sits on top and the Memory, Sequence (J11), Collections (J12), Threads (J13) and Console tabs
 * show the current step (J08). The Threads tab also offers recorded concurrency examples. Tests shows the
 * latest JUnit results (J10). Findings shows the design review of the board's code (J14).
 */
import { Maximize2, Minimize2, PanelBottomClose, PanelBottomOpen } from 'lucide-react';
import { SAMPLE_BOARD_NAME, SAMPLE_TRACE } from './sample-trace';
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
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
import {
  DRAWER_MAX_HEIGHT,
  DRAWER_MIN_HEIGHT,
  clampDrawerHeight,
  drawerBodyHeight,
  resizeByKey,
  type DrawerSize,
} from './drawer-size';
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
  size = AUTO_SIZE,
  onSize,
  onOpen,
  onTab,
  onError,
}: {
  open: boolean;
  /** Body height (drag the top edge up to grow it; J22b). Automatic until first resized. */
  size?: DrawerSize;
  onSize?: (size: DrawerSize) => void;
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
  const resize = useDrawerResize(size, (next) => onSize?.(next));
  const toggleMaximized = () => {
    if (!open) onOpen(true);
    onSize?.({ ...size, maximized: !size.maximized });
  };
  const maximized = open && size.maximized;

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
      className="flex shrink-0 flex-col border-t border-[var(--border-hairline)] bg-[var(--bg-elevated)]"
    >
      {open && (
        <div
          role="separator"
          aria-orientation="horizontal"
          aria-label="Resize bottom drawer"
          aria-controls="drawer-body"
          aria-valuemin={DRAWER_MIN_HEIGHT}
          aria-valuemax={DRAWER_MAX_HEIGHT}
          aria-valuenow={resize.valueNow()}
          aria-valuetext={size.maximized ? 'Maximised' : `${resize.valueNow()} pixels`}
          tabIndex={0}
          data-testid="drawer-resize"
          onPointerDown={resize.onPointerDown}
          onPointerMove={resize.onPointerMove}
          onPointerUp={resize.onPointerUp}
          onPointerCancel={resize.onPointerUp}
          onDoubleClick={toggleMaximized}
          onKeyDown={resize.onKeyDown}
          title="Drag up or down to resize (double-click to maximise)"
          className="group -mt-1 flex h-2 cursor-row-resize touch-none select-none items-center justify-center focus-visible:outline-none"
        >
          <span className="h-1 w-10 rounded-full bg-[var(--border-strong)] group-hover:bg-[var(--accent)] group-focus-visible:bg-[var(--accent)] transition-colors duration-150" />
        </div>
      )}
      <div className="flex h-9 items-center gap-1 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]/50 px-2.5">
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
              className={`min-h-6 touch-none rounded-md px-2 py-1 text-xs transition-[background-color,color] duration-150 cursor-pointer ${
                tabs.dragging === t ? 'cursor-grabbing opacity-70 ring-1 ring-[var(--accent)]' : ''
              } ${
                open && t === tab
                  ? 'bg-[var(--accent-tint)] font-semibold text-[var(--accent)]'
                  : 'text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
              }`}
            >
              {TABS[t].label}
              {t === 'findings' && review.findings.length > 0 && (
                <span
                  data-testid="findings-count"
                  className={`ml-1 rounded-full px-1 text-[10px] font-semibold text-white tabular-nums ${worst === 'error' ? 'bg-[var(--status-danger)]' : worst === 'warn' ? 'bg-[var(--status-warn)]' : 'bg-[var(--accent)]'}`}
                >
                  {review.findings.length}
                </span>
              )}
            </button>
          ))}
        </div>
        <button
          type="button"
          data-testid="drawer-maximize"
          onClick={toggleMaximized}
          aria-pressed={maximized}
          aria-label={maximized ? 'Restore bottom drawer size' : 'Maximise bottom drawer'}
          title={maximized ? 'Restore size' : 'Maximise (more room for memory and sequence)'}
          className="ml-auto inline-flex h-6 w-6 items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--accent)] transition-[background-color,color] duration-150 cursor-pointer"
        >
          {maximized ? <Minimize2 size={14} aria-hidden /> : <Maximize2 size={14} aria-hidden />}
        </button>
        <button
          type="button"
          data-testid="drawer-toggle"
          className="inline-flex h-6 w-6 items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--accent)] transition-[background-color,color] duration-150 cursor-pointer"
          aria-expanded={open}
          aria-controls="drawer-body"
          aria-label={open ? 'Hide bottom drawer' : 'Show bottom drawer'}
          title={`${open ? 'Hide' : 'Show'} bottom drawer (Ctrl/⌘+J)`}
          onClick={() => onOpen(!open)}
        >
          {open ? (
            <PanelBottomClose size={14} aria-hidden />
          ) : (
            <PanelBottomOpen size={14} aria-hidden />
          )}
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
          id="drawer-body"
          ref={resize.body}
          data-maximized={size.maximized ? 'true' : undefined}
          style={{ height: drawerBodyHeight(size) }}
          aria-label={TABS[tab].label}
          className={`${size.maximized || size.heightPx !== null ? '' : (player && (tab === 'memory' || tab === 'sequence' || tab === 'collections' || tab === 'threads')) || (!player && tab === 'threads') || tab === 'findings' ? 'h-72' : 'h-36'} min-h-0 overflow-auto px-3 py-2 text-xs text-slate-500`}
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
                    className="rounded-md border border-[var(--border-strong)] bg-[var(--bg-page)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-[border-color,color] duration-150 cursor-pointer"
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

const AUTO_SIZE: DrawerSize = { heightPx: null, maximized: false };

/**
 * Drag-to-resize for the drawer body (J22b, same as SysDraw's metrics drawer): dragging the top
 * edge up grows the drawer and pushes the Coding | Workflow panes up; dragging down shrinks it.
 * Focused, the edge takes ↑/↓, Page Up/Down, Home/End and Enter. The first resize starts from the
 * body's measured (automatic) height.
 */
function useDrawerResize(size: DrawerSize, onSize: (size: DrawerSize) => void) {
  const body = useRef<HTMLDivElement>(null);
  const drag = useRef<{ startY: number; startH: number } | null>(null);
  const measured = () =>
    body.current?.getBoundingClientRect().height || size.heightPx || DRAWER_MIN_HEIGHT;
  return {
    body,
    valueNow: () => Math.round(size.heightPx ?? measured()),
    onPointerDown: (e: PointerEvent<HTMLDivElement>) => {
      if (e.button !== 0) return;
      e.preventDefault();
      e.currentTarget.setPointerCapture?.(e.pointerId);
      drag.current = { startY: e.clientY, startH: measured() };
    },
    onPointerMove: (e: PointerEvent<HTMLDivElement>) => {
      const d = drag.current;
      if (!d) return;
      // Dragging up (smaller clientY) grows the drawer.
      onSize({ heightPx: clampDrawerHeight(d.startH + (d.startY - e.clientY)), maximized: false });
    },
    onPointerUp: (e: PointerEvent<HTMLDivElement>) => {
      drag.current = null;
      e.currentTarget.releasePointerCapture?.(e.pointerId);
    },
    onKeyDown: (e: KeyboardEvent<HTMLDivElement>) => {
      const next = resizeByKey(e.key, size, measured());
      if (!next) return;
      e.preventDefault();
      onSize(next);
    },
  };
}

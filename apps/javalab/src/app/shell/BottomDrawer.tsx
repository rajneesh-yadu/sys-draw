/**
 * Bottom drawer: execution and review views. With a trace open on the active board, the player
 * bar sits on top and the Memory, Sequence (J11), Collections (J12), Threads (J13) and Console tabs
 * show the current step (J08). The Threads tab also offers recorded concurrency examples. Tests shows the
 * latest JUnit results (J10). Findings shows the design review of the board's code (J14).
 */
import { SAMPLE_BOARD_NAME, SAMPLE_TRACE } from './sample-trace';
import { useMemo } from 'react';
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
import { DRAWER_TABS, type DrawerTab } from '../prefs';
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
  onOpen,
  onTab,
  onError,
}: {
  open: boolean;
  tab: DrawerTab;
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
        <div role="tablist" aria-label="Views" className="flex gap-1">
          {DRAWER_TABS.map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={open && t === tab}
              onClick={() => {
                onTab(t);
                onOpen(true);
              }}
              className={`rounded px-2 py-0.5 text-xs ${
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
                        <span className="text-slate-400">{ex.summary}</span>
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

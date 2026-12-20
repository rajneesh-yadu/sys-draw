/**
 * The JavaLab shell (platform layout, same as SysDraw):
 * projects | palette | centre (board tabs, code left / diagram right, bottom drawer) | inspector.
 */
import { ArrowLeft, FolderTree, Shapes, Share2 } from 'lucide-react';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useStore } from 'zustand';
import { parseLearningReturn } from '@repo/platform';
import {
  CloudAccountMenu,
  Dialog,
  ErrorBoundary,
  ShareBoardDialog,
  THEME_LABEL,
  useThemePreference,
  type ThemePref,
} from '@repo/platform/ui';
import type { JavaLabCloudServices } from '../cloud';
import type { ModeId } from '@/core';
import {
  modeItems,
  modeRegistry,
  ModePicker,
  ModeSwitcher,
  nextPredictItem,
  predictItems,
  PracticeSetPicker,
  ProgressPage,
  setTopics,
  type Suggestion,
} from '@/modes';
import { registry } from '@/registry';
import { boardPath } from '../routes';
import {
  createRunnerClient,
  createRunnerMonitor,
  type RunnerClient,
  type RunnerMonitor,
} from '@/runner-client';
import { savePrefs, type DrawerTab, type UiPrefs } from '../prefs';
import {
  activeBoard,
  BoardModelProvider,
  CodeLinksContext,
  problemOf,
  createCodeLinksStore,
  createRunsStore,
  createModeServices,
  createTraceSessionsStore,
  ModeHostRunner,
  ModeServicesContext,
  type ModeServices,
  RunnerContext,
  type RunnerServices,
  TraceSessionsContext,
  useBoardPlayer,
  useWorkspace,
  useWorkspaceStore,
} from '../workspace';
import { BoardTabs } from './BoardTabs';
import { BottomDrawer } from './BottomDrawer';
import { Dock } from './Dock';
import { SplitPane } from './SplitPane';
import { useShellLayout } from './layout';
import { CodePane } from './CodePane';
import { DiagramPane } from './DiagramPane';
import { Inspector } from './Inspector';
import {
  modeLabel,
  practiceKindFor,
  startPracticeItem,
  startPracticeSet,
  switchMode,
} from './mode-actions';
import { PracticeColumn } from './PracticeColumn';
import { Palette } from './Palette';
import { ProblemColumn, ProblemStartDialog } from './ProblemColumn';
import { ProjectsPanel } from './ProjectsPanel';
import { RunBar } from './RunBar';
import { GlobalShortcuts } from './GlobalShortcuts';
import { createShortcutRegistry } from './shortcuts';
import { ShortcutsHelp, ShortcutsProvider } from './ShortcutsUi';
import { RunnerStatusDot } from './RunnerStatus';

/** Runner wiring; tests pass a fake client (and a monitor that never polls). */
export interface ShellRunner {
  client?: RunnerClient;
  monitor?: RunnerMonitor;
}

function createRunnerServices(runner: ShellRunner = {}): RunnerServices {
  const client = runner.client ?? createRunnerClient();
  return {
    client,
    monitor: runner.monitor ?? createRunnerMonitor(client),
    runs: createRunsStore(),
  };
}

/** Keeps the active board's trace player in step with the editor's breakpoints. */
function BreakpointSync() {
  const board = useWorkspace(activeBoard);
  const player = useBoardPlayer(board.id);
  useEffect(() => player?.setBreakpoints(board.breakpoints), [player, board.breakpoints]);
  return null;
}

/** The LLD guide for a problem board (J15), the mode panel of a practice board (J20), else the inspector. */
function RightColumn({
  theme,
  onError,
  onResult,
}: {
  theme: 'light' | 'dark';
  onError: (message: string) => void;
  onResult: (tab: DrawerTab) => void;
}) {
  const board = useWorkspace(activeBoard);
  const problem = problemOf(board);
  if (board.problem && problem) {
    return (
      <ProblemColumn
        board={{ ...board, problem: board.problem }}
        problem={problem}
        theme={theme}
        onError={onError}
        onResult={onResult}
      />
    );
  }
  if (board.practice && ['learn', 'predict', 'debug', 'refactor'].includes(board.mode)) {
    return <PracticeColumn board={board} />;
  }
  return <Inspector onError={onError} />;
}

/** Title of the right dock: it shows what RightColumn renders. */
function rightColumnTitle(board: ReturnType<typeof activeBoard>): string {
  if (board.problem && problemOf(board)) return 'LLD guide';
  if (board.practice && ['learn', 'predict', 'debug', 'refactor'].includes(board.mode)) {
    return 'Practice';
  }
  return 'Inspector';
}

const LEFT_SECTIONS = [
  { label: 'Projects', icon: FolderTree },
  { label: 'Palette', icon: Shapes },
] as const;

const NEXT_THEME: Record<ThemePref, ThemePref> = { system: 'light', light: 'dark', dark: 'system' };

const SAVE_LABEL = {
  saved: 'Saved',
  unsaved: 'Unsaved changes',
  saving: 'Saving…',
  error: 'Save failed',
  off: 'Not saving (storage unavailable)',
} as const;

export function AppShell({
  base,
  initialPrefs,
  syncUrl = true,
  runner,
  modes,
  cloud,
  topBanner,
  onBeforeShare,
}: {
  /** '/javalab' in the host, '' standalone. */
  base: string;
  initialPrefs: UiPrefs;
  /** Keep the address bar on `/javalab/board/<id>` for the active board. */
  syncUrl?: boolean;
  runner?: ShellRunner;
  /** Mode and progress services (tests pass their own progress store and clock). */
  modes?: ModeServices;
  cloud?: JavaLabCloudServices;
  topBanner?: ReactNode;
  onBeforeShare?: () => Promise<void>;
}) {
  const [prefs, setPrefsState] = useState(initialPrefs);
  const [notice, setNotice] = useState<string | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  /** LLD problem whose start screen is open (J15), and in which mode (J20). */
  const [startProblem, setStartProblem] = useState<{
    id: string;
    mode: 'guided-lld' | 'interview';
  } | null>(null);
  const startingProblem = startProblem
    ? registry.lldProblems().find((p) => p.id === startProblem.id)
    : undefined;
  /** Mode picker or Progress page (J20). */
  const [modeDialog, setModeDialog] = useState<
    { kind: 'pick'; mode: ModeId } | { kind: 'progress' } | null
  >(null);
  const [modeServices] = useState(() => modes ?? createModeServices());
  const [shortcuts] = useState(() => createShortcutRegistry());
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [links] = useState(createCodeLinksStore);
  const [traces] = useState(createTraceSessionsStore);
  const [services] = useState(() => createRunnerServices(runner));
  useEffect(() => {
    services.monitor.start();
    return () => services.monitor.stop();
  }, [services]);
  const setPrefs = (patch: Partial<UiPrefs>) =>
    setPrefsState((p) => {
      const next = { ...p, ...patch };
      savePrefs(next);
      return next;
    });
  const theme = useThemePreference(prefs.theme);
  const layout = useShellLayout();
  /** The drawer tab is per board (falls back to the device's last tab); open/closed is per device. */
  const drawerTab = layout.drawerTab ?? prefs.drawerTab;
  const showTab = (tab: DrawerTab) => {
    setPrefs({ drawerTab: tab, drawerOpen: true });
    layout.set({ drawerTab: tab });
  };

  const activeBoardId = useWorkspace((s) => s.activeBoardId);
  const activeBoardName = useWorkspace((s) => s.data.boards[s.activeBoardId]?.name ?? 'Untitled');
  const rightTitle = useWorkspace((s) => rightColumnTitle(activeBoard(s)));
  const activeMode = useWorkspace((s) => s.data.boards[s.activeBoardId]?.mode ?? 'sandbox');
  const workspace = useWorkspaceStore();
  const attempts = useStore(modeServices.progress, (s) => s.attempts);
  const doneIds = useMemo(
    () => new Set(attempts.filter((a) => a.completed).map((a) => a.subjectId)),
    [attempts],
  );
  const report = (r: { ok: boolean; reason?: string }) => {
    if (!r.ok && r.reason) setNotice(r.reason);
  };
  const pickMode = (mode: ModeId) => {
    const r = switchMode(workspace, mode);
    if (r.kind === 'pick') setModeDialog({ kind: 'pick', mode });
    if (r.kind === 'error') setNotice(r.reason);
  };
  /** Start `mode` on an item (picker, palette, Progress page). */
  const startItem = (mode: ModeId, kind: string, id: string) => {
    setModeDialog(null);
    if (kind === 'problem') {
      setStartProblem({ id, mode: mode === 'interview' ? 'interview' : 'guided-lld' });
      return;
    }
    report(
      startPracticeItem(workspace, modeServices.registry, mode, practiceKindFor(mode, kind), id),
    );
  };
  const saveState = useWorkspace((s) => s.saveState);
  const saveError = useWorkspace((s) => s.saveError);

  useEffect(() => {
    if (!syncUrl) return;
    const path = boardPath(base, activeBoardId);
    if (window.location.pathname !== path) {
      window.history.replaceState(window.history.state, '', `${path}${window.location.search}`);
    }
  }, [base, activeBoardId, syncUrl]);

  useEffect(() => {
    if (notice === null) return;
    const t = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(t);
  }, [notice]);

  const learningReturn =
    typeof window !== 'undefined'
      ? parseLearningReturn(
          window.location.search,
          (import.meta.env as Record<string, string | undefined>).VITE_LEARNING_APP_URL,
        )
      : null;

  return (
    <ModeServicesContext.Provider value={modeServices}>
      <RunnerContext.Provider value={services}>
        <ShortcutsProvider registry={shortcuts}>
          <div
            data-testid="javalab-shell"
            className="flex h-full flex-col bg-white text-slate-800 dark:bg-slate-950 dark:text-slate-100"
          >
            {topBanner}
            <header className="flex h-10 shrink-0 items-center gap-3 border-b border-slate-200 px-3 dark:border-slate-800">
              {learningReturn && (
                <a
                  href={learningReturn.href}
                  data-testid="back-to-learning-link"
                  className="inline-flex shrink-0 items-center gap-1 rounded border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700 no-underline hover:bg-indigo-100 dark:border-indigo-900 dark:bg-indigo-950/60 dark:text-indigo-300 dark:hover:bg-indigo-950"
                >
                  <ArrowLeft size={12} aria-hidden />
                  <span>{learningReturn.label}</span>
                </a>
              )}
              <h1 className="text-sm font-semibold">JavaLab</h1>
              <a
                href="/sysdraw"
                className="text-xs text-indigo-600 hover:underline dark:text-indigo-400"
              >
                SysDraw
              </a>
              {notice !== null && (
                <p role="alert" className="text-xs text-red-700 dark:text-red-400">
                  {notice}
                </p>
              )}
              <div className="ml-auto flex items-center gap-3 text-xs">
                <ModeSwitcher modes={modeRegistry.list()} current={activeMode} onPick={pickMode} />
                <button
                  type="button"
                  className="rounded px-2 py-0.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                  onClick={() => setModeDialog({ kind: 'progress' })}
                >
                  Progress
                </button>
                <RunnerStatusDot />
                <span
                  data-testid="save-status"
                  data-state={saveState}
                  title={saveError}
                  className={saveState === 'error' ? 'text-red-600' : 'text-slate-500'}
                >
                  {SAVE_LABEL[saveState]}
                </span>
                <button
                  type="button"
                  className="rounded px-2 py-0.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                  onClick={() => setShowShortcuts(true)}
                  aria-keyshortcuts="Shift+?"
                  title="Keyboard shortcuts (?)"
                >
                  Shortcuts
                </button>
                <button
                  type="button"
                  className="rounded px-2 py-0.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                  onClick={() => setPrefs({ theme: NEXT_THEME[prefs.theme] })}
                  title="Change theme"
                >
                  Theme: {THEME_LABEL[prefs.theme]}
                </button>
                {cloud?.backend && (
                  <button
                    type="button"
                    data-testid="open-share-dialog"
                    className="flex items-center gap-1 rounded border border-slate-300 px-2 py-0.5 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                    onClick={() => setShareOpen(true)}
                    title="Share read-only link"
                  >
                    <Share2 size={12} aria-hidden />
                    <span>Share</span>
                  </button>
                )}
                {cloud && <CloudAccountMenu auth={cloud.auth} sync={cloud.sync} />}
              </div>
            </header>

            <div className="flex min-h-0 flex-1">
              <Dock
                side="left"
                label="left panel"
                title="Projects & Palette"
                sections={LEFT_SECTIONS}
                shortcut="Ctrl/⌘+Alt+←"
                open={layout.leftOpen}
                onToggle={(leftOpen) => layout.set({ leftOpen })}
              >
                <ErrorBoundary name="Projects" app="javalab" compact>
                  <ProjectsPanel onError={setNotice} />
                </ErrorBoundary>
                <ErrorBoundary name="Palette" app="javalab" compact>
                  <Palette
                    section={prefs.palette}
                    onSection={(palette) => setPrefs({ palette })}
                    onError={setNotice}
                    onOpenProblem={(id) => setStartProblem({ id, mode: 'guided-lld' })}
                    onOpenLearn={(kind, id) => startItem('learn', kind, id)}
                  />
                </ErrorBoundary>
              </Dock>
              <TraceSessionsContext.Provider value={traces}>
                <BreakpointSync />
                <CodeLinksContext.Provider value={links}>
                  <BoardModelProvider>
                    <ModeHostRunner onResult={showTab} onError={setNotice} />
                    <GlobalShortcuts
                      onResult={showTab}
                      layout={layout}
                      drawerOpen={prefs.drawerOpen}
                      onDrawer={(drawerOpen) => setPrefs({ drawerOpen })}
                      onTab={showTab}
                      onHelp={() => setShowShortcuts(true)}
                      onSearchSection={() => setPrefs({ palette: 'lessons' })}
                    />
                    <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
                      <BoardTabs onError={setNotice} />
                      <ErrorBoundary name="Run" app="javalab" compact resetKey={activeBoardId}>
                        <RunBar onResult={showTab} />
                      </ErrorBoundary>
                      <SplitPane
                        split={layout.split}
                        onSplit={(split) => layout.set({ split })}
                        left={
                          <ErrorBoundary name="Code" app="javalab" resetKey={activeBoardId}>
                            <CodePane onError={setNotice} theme={theme} />
                          </ErrorBoundary>
                        }
                        right={
                          <ErrorBoundary name="Diagram" app="javalab" resetKey={activeBoardId}>
                            <DiagramPane theme={theme} />
                          </ErrorBoundary>
                        }
                      />
                      {/* inside the providers: the Findings tab reads the board's review (J14) */}
                      <BottomDrawer
                        open={prefs.drawerOpen}
                        tab={drawerTab}
                        order={layout.order}
                        onReorder={(drawerOrder) => layout.set({ drawerOrder })}
                        size={{
                          heightPx: prefs.drawerHeightPx,
                          maximized: prefs.drawerMaximized,
                        }}
                        onSize={(next) =>
                          setPrefs({
                            drawerHeightPx: next.heightPx,
                            drawerMaximized: next.maximized,
                          })
                        }
                        onOpen={(drawerOpen) => setPrefs({ drawerOpen })}
                        onTab={showTab}
                        onError={setNotice}
                      />
                    </main>
                    {/* right column: the LLD guide on problem boards (J15), else the inspector */}
                    <Dock
                      side="right"
                      label="right panel"
                      title={rightTitle}
                      shortcut="Ctrl/⌘+Alt+→"
                      open={layout.rightOpen}
                      onToggle={(rightOpen) => layout.set({ rightOpen })}
                    >
                      <ErrorBoundary
                        name="Inspector"
                        app="javalab"
                        compact
                        resetKey={activeBoardId}
                      >
                        <RightColumn theme={theme} onError={setNotice} onResult={showTab} />
                      </ErrorBoundary>
                    </Dock>
                  </BoardModelProvider>
                </CodeLinksContext.Provider>
              </TraceSessionsContext.Provider>
            </div>
            {cloud && (
              <ShareBoardDialog
                open={shareOpen}
                onClose={() => setShareOpen(false)}
                auth={cloud.auth}
                backend={cloud.backend}
                scope="javalab"
                appPrefix="/javalab"
                boardId={activeBoardId}
                boardName={activeBoardName}
                {...(onBeforeShare ? { onBeforePublish: onBeforeShare } : {})}
              />
            )}
            {startingProblem && startProblem && (
              <ProblemStartDialog
                problem={startingProblem}
                mode={startProblem.mode}
                onClose={() => setStartProblem(null)}
                onError={setNotice}
              />
            )}
            {modeDialog?.kind === 'pick' && (
              <Dialog
                title={`${modeLabel(modeDialog.mode)}: what do you want to practise?`}
                onClose={() => setModeDialog(null)}
                wide
                testId="mode-picker-dialog"
              >
                {modeDialog.mode === 'predict' && (
                  <PracticeSetPicker
                    topics={setTopics(predictItems(modeServices.registry))}
                    onStart={(topic, size) => {
                      setModeDialog(null);
                      report(
                        startPracticeSet(
                          workspace,
                          modeServices.registry,
                          topic,
                          size,
                          modeServices.random,
                        ),
                      );
                    }}
                  />
                )}
                <ModePicker
                  mode={modeRegistry.require(modeDialog.mode)}
                  items={modeItems(modeServices.registry, modeDialog.mode)}
                  done={doneIds}
                  onPick={(item) => startItem(modeDialog.mode, item.kind, item.id)}
                  onCancel={() => setModeDialog(null)}
                  extra={
                    modeDialog.mode === 'predict'
                      ? {
                          label: 'Start practising (next unanswered question)',
                          onClick: () => {
                            const next = nextPredictItem(
                              predictItems(modeServices.registry),
                              attempts,
                            );
                            if (next) startItem('predict', 'quiz', next.quiz.id);
                          },
                        }
                      : undefined
                  }
                />
              </Dialog>
            )}
            {showShortcuts && (
              <Dialog
                title="Keyboard shortcuts"
                onClose={() => setShowShortcuts(false)}
                testId="shortcuts-dialog"
              >
                <ShortcutsHelp />
              </Dialog>
            )}
            {modeDialog?.kind === 'progress' && (
              <Dialog
                title="Progress"
                onClose={() => setModeDialog(null)}
                wide
                testId="progress-dialog"
              >
                <ProgressPage
                  attempts={attempts}
                  registry={modeServices.registry}
                  modeLabel={modeLabel}
                  others={modeServices.otherApps()}
                  onPractice={(s: Suggestion) => startItem(s.mode, s.kind, s.id)}
                  onClear={() => modeServices.progress.getState().clear()}
                />
              </Dialog>
            )}
          </div>
        </ShortcutsProvider>
      </RunnerContext.Provider>
    </ModeServicesContext.Provider>
  );
}

/**
 * The JavaLab shell (platform layout, same as SysDraw):
 * projects | palette | centre (board tabs, code left / diagram right, bottom drawer) | inspector.
 */
import {
  BarChart3,
  FolderTree,
  Keyboard,
  Monitor,
  Moon,
  Shapes,
  Share2,
  Sun,
} from 'lucide-react';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useStore } from 'zustand';
import { parseLearningReturn } from '@repo/platform';
import {
  CloudAccountMenu,
  Dialog,
  ErrorBoundary,
  LabsAppSwitcher,
  PanelLayoutToggles,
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
const THEME_ICON = { light: Sun, dark: Moon, system: Monitor } as const;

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

  const ThemeIcon = THEME_ICON[prefs.theme];
  const nextTheme = NEXT_THEME[prefs.theme];

  return (
    <ModeServicesContext.Provider value={modeServices}>
      <RunnerContext.Provider value={services}>
        <ShortcutsProvider registry={shortcuts}>
          <div
            data-testid="javalab-shell"
            className="flex h-full flex-col bg-[var(--bg-page)] text-[var(--text-primary)]"
          >
            {topBanner}
            <header className="flex h-12 shrink-0 items-center gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3">
              <LabsAppSwitcher
                active="javalab"
                siblingHref="/sysdraw"
                learningReturn={learningReturn}
              />
              {notice !== null && (
                <p
                  role="alert"
                  className="truncate rounded-md border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-2 py-0.5 text-xs text-[var(--status-danger)]"
                >
                  {notice}
                </p>
              )}
              <div className="ml-auto flex shrink-0 items-center gap-1.5 text-xs text-[var(--text-muted)]">
                <ModeSwitcher modes={modeRegistry.list()} current={activeMode} onPick={pickMode} />
                <button
                  type="button"
                  className="inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--accent)] transition-[background-color,color] duration-150 cursor-pointer"
                  onClick={() => setModeDialog({ kind: 'progress' })}
                >
                  <BarChart3 size={14} aria-hidden />
                  <span>Progress</span>
                </button>
                <RunnerStatusDot />
                <span
                  data-testid="save-status"
                  data-state={saveState}
                  title={saveError}
                  className={`px-1.5 text-xs ${saveState === 'error' ? 'font-medium text-[var(--status-danger)]' : 'text-[var(--text-muted)]'}`}
                >
                  {SAVE_LABEL[saveState]}
                </span>
                <span className="mx-0.5 h-4 w-px bg-[var(--border-hairline)]" aria-hidden />
                <PanelLayoutToggles
                  leftOpen={layout.leftOpen}
                  bottomOpen={prefs.drawerOpen}
                  rightOpen={layout.rightOpen}
                  onToggleLeft={() => layout.set({ leftOpen: !layout.leftOpen })}
                  onToggleBottom={() => setPrefs({ drawerOpen: !prefs.drawerOpen })}
                  onToggleRight={() => layout.set({ rightOpen: !layout.rightOpen })}
                />
                <button
                  type="button"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[var(--border-hairline)] bg-[var(--bg-page)] text-[var(--text-muted)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent)] transition-[border-color,color] duration-150 cursor-pointer"
                  onClick={() => setShowShortcuts(true)}
                  aria-label="Shortcuts"
                  aria-keyshortcuts="Shift+?"
                  title="Keyboard shortcuts (?)"
                >
                  <Keyboard size={15} aria-hidden />
                </button>
                {cloud?.backend && (
                  <button
                    type="button"
                    data-testid="open-share-dialog"
                    className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-page)] px-2.5 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent)] transition-[border-color,color] duration-150 cursor-pointer"
                    onClick={() => setShareOpen(true)}
                    title="Share read-only link"
                  >
                    <Share2 size={13} aria-hidden />
                    <span>Share</span>
                  </button>
                )}
                {cloud && <CloudAccountMenu auth={cloud.auth} sync={cloud.sync} />}
                <button
                  type="button"
                  data-testid="theme-toggle"
                  data-theme-pref={prefs.theme}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[var(--border-hairline)] bg-[var(--bg-page)] text-[var(--text-muted)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent)] transition-[border-color,color] duration-150 cursor-pointer"
                  onClick={() => setPrefs({ theme: nextTheme })}
                  aria-label={`Theme: ${THEME_LABEL[prefs.theme]}. Switch to ${THEME_LABEL[nextTheme]}`}
                  title={`Theme: ${THEME_LABEL[prefs.theme]} (click for ${THEME_LABEL[nextTheme]})`}
                >
                  <ThemeIcon size={15} aria-hidden />
                </button>
              </div>
            </header>

            <div className="flex min-h-0 flex-1">
              <Dock
                side="left"
                label="left panel"
                title="Projects & Palette"
                sections={LEFT_SECTIONS}
                shortcut="Ctrl/⌘+B or ["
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
                      shortcut="Ctrl/⌘+. or ]"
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

/**
 * The JavaLab shell (platform layout, same as SysDraw):
 * projects | palette | centre (board tabs, code left / diagram right, bottom drawer) | inspector.
 */
import { useEffect, useState } from 'react';
import { ErrorBoundary, THEME_LABEL, useThemePreference, type ThemePref } from '@repo/platform/ui';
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
  createTraceSessionsStore,
  RunnerContext,
  type RunnerServices,
  TraceSessionsContext,
  useBoardPlayer,
  useWorkspace,
} from '../workspace';
import { BoardTabs } from './BoardTabs';
import { BottomDrawer } from './BottomDrawer';
import { CodePane } from './CodePane';
import { DiagramPane } from './DiagramPane';
import { Inspector } from './Inspector';
import { Palette } from './Palette';
import { ProblemColumn, ProblemStartDialog } from './ProblemColumn';
import { ProjectsPanel } from './ProjectsPanel';
import { RunBar } from './RunBar';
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

/** The LLD guide for a problem board (J15), else the board inspector. */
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
  return <Inspector onError={onError} />;
}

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
}: {
  /** '/javalab' in the host, '' standalone. */
  base: string;
  initialPrefs: UiPrefs;
  /** Keep the address bar on `/javalab/board/<id>` for the active board. */
  syncUrl?: boolean;
  runner?: ShellRunner;
}) {
  const [prefs, setPrefsState] = useState(initialPrefs);
  const [notice, setNotice] = useState<string | null>(null);
  /** LLD problem whose start screen is open (J15). */
  const [startProblem, setStartProblem] = useState<string | null>(null);
  const startingProblem = startProblem
    ? registry.lldProblems().find((p) => p.id === startProblem)
    : undefined;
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
  const showTab = (drawerTab: DrawerTab) => setPrefs({ drawerTab, drawerOpen: true });

  const activeBoardId = useWorkspace((s) => s.activeBoardId);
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

  return (
    <RunnerContext.Provider value={services}>
      <div
        data-testid="javalab-shell"
        className="flex h-full flex-col bg-white text-slate-800 dark:bg-slate-950 dark:text-slate-100"
      >
        <header className="flex h-10 shrink-0 items-center gap-3 border-b border-slate-200 px-3 dark:border-slate-800">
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
              onClick={() => setPrefs({ theme: NEXT_THEME[prefs.theme] })}
              title="Change theme"
            >
              Theme: {THEME_LABEL[prefs.theme]}
            </button>
          </div>
        </header>

        <div className="flex min-h-0 flex-1">
          <ErrorBoundary name="Projects" app="javalab" compact>
            <ProjectsPanel onError={setNotice} />
          </ErrorBoundary>
          <ErrorBoundary name="Palette" app="javalab" compact>
            <Palette
              section={prefs.palette}
              onSection={(palette) => setPrefs({ palette })}
              onError={setNotice}
              onOpenProblem={(id) => setStartProblem(id)}
            />
          </ErrorBoundary>
          <TraceSessionsContext.Provider value={traces}>
            <BreakpointSync />
            <CodeLinksContext.Provider value={links}>
              <BoardModelProvider>
                <main className="flex min-w-0 flex-1 flex-col">
                  <BoardTabs onError={setNotice} />
                  <ErrorBoundary name="Run" app="javalab" compact resetKey={activeBoardId}>
                    <RunBar onResult={showTab} />
                  </ErrorBoundary>
                  <div className="grid min-h-0 flex-1 grid-cols-2">
                    <ErrorBoundary name="Code" app="javalab" resetKey={activeBoardId}>
                      <CodePane onError={setNotice} theme={theme} />
                    </ErrorBoundary>
                    <ErrorBoundary name="Diagram" app="javalab" resetKey={activeBoardId}>
                      <DiagramPane theme={theme} />
                    </ErrorBoundary>
                  </div>
                  {/* inside the providers: the Findings tab reads the board's review (J14) */}
                  <BottomDrawer
                    open={prefs.drawerOpen}
                    tab={prefs.drawerTab}
                    onOpen={(drawerOpen) => setPrefs({ drawerOpen })}
                    onTab={(drawerTab) => setPrefs({ drawerTab })}
                    onError={setNotice}
                  />
                </main>
                {/* right column: the LLD guide on problem boards (J15), else the inspector */}
                <ErrorBoundary name="Inspector" app="javalab" compact resetKey={activeBoardId}>
                  <RightColumn theme={theme} onError={setNotice} onResult={showTab} />
                </ErrorBoundary>
              </BoardModelProvider>
            </CodeLinksContext.Provider>
          </TraceSessionsContext.Provider>
        </div>
        {startingProblem && (
          <ProblemStartDialog
            problem={startingProblem}
            onClose={() => setStartProblem(null)}
            onError={setNotice}
          />
        )}
      </div>
    </RunnerContext.Provider>
  );
}

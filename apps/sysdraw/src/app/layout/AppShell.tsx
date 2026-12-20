import {
  ChevronLeft,
  ChevronRight,
  FolderTree,
  Keyboard,
  Monitor,
  Moon,
  PanelLeftOpen,
  PanelRightOpen,
  Search,
  Shapes,
  Share2,
  Sun,
} from 'lucide-react';
import { parseLearningReturn } from '@repo/platform';
import {
  CloudAccountMenu,
  LabsAppSwitcher,
  PanelLayoutToggles,
  ShareBoardDialog,
} from '@repo/platform/ui';
import { useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import { useStore } from 'zustand';
import {
  BoardCanvas,
  CanvasProvider,
  createReviewStore,
  createSecurityStore,
  createTraceStore,
  Palette,
  FindingsPanel,
  SecurityPanel,
  TracePanel,
} from '@/canvas';
import { Inspector } from '@/inspector';
import { MetricsDrawer } from '@/metrics-ui';
import { registry } from '@/registry';
import {
  createModeStore,
  createProgressStore,
  ModePanel,
  ModesProvider,
  ModeSwitcher,
  ProgressButton,
  useModeRunner,
} from '@/modes';
import type { Autosave } from '@/persistence';
import { ProblemBriefButton, ProblemsButton } from '@/problems';
import {
  projectOfBoard,
  useBoardStoreApi,
  useSimulationStoreApi,
  useWorkspaceStore,
  useWorkspaceStoreApi,
  type SimulationStore,
} from '@/store';
import { useSimulationRunner } from '../simulation/useSimulationRunner';
import { useTraceRunner } from '../trace/useTraceRunner';
import { useReviewRunner } from '../review/useReviewRunner';
import { useSecurityRunner } from '../security/useSecurityRunner';
import { EstimatorTopBarButton } from '../estimator/EstimatorTopBarButton';
import {
  BoardTabs,
  NoticeProvider,
  ProjectSidebar,
  ProviderSwitcher,
  SaveStatus,
} from '../workspace';
import { useNotice } from '../workspace/notice-context';
import { buildCommands } from '../commands/commands';
import { CommandPalette } from '../commands/CommandPalette';
import { ShortcutSheet } from '../commands/ShortcutSheet';
import { APP_SHORTCUT_KEYS, appShortcutFor, isTextField } from '../commands/shortcuts';
import { UiStoreContext, useUiStore, useUiStoreApi } from '../ui/context';
import { THEME_LABEL, useThemeEffect } from '../ui/theme';
import { createUiStore, type UiStore } from '../ui/ui-store';
import { sysdrawBasePath, type SysDrawCloudServices } from '../auth/cloud';
import { ErrorBoundary } from './ErrorBoundary';

/**
 * The app shell: project sidebar, palette, board tabs over the canvas, inspector, metrics drawer.
 * Palette and canvas: S04. Inspector: S05. Projects, tabs, snapshots and saving: S06.
 * Metrics drawer, canvas overlays and auto-simulation: S08.
 * `autosave` comes from persistence (main.tsx); without it nothing is saved (tests).
 * `simulate` (default true) keeps the open board simulated (300 ms after each change, or on Run).
 * S17: "Problems" (browser + start) and, on a problem board, "Brief" in the top bar.
 * S18: mode switcher + "Progress" in the top bar; the mode's panel beside the canvas; the mode
 * runner drives the controllers (progress is kept in localStorage by the modes module).
 * S20: "Estimate" in the top bar (back-of-envelope calculator; pushes into the scenario).
 * S21: theme (top bar), collapsible Projects / Palette (left rail, Ctrl/⌘+B), resizable and
 * maximisable metrics drawer, command palette (Ctrl/⌘+K), shortcut sheet (?), and an error
 * boundary around every region. `uiStore` (optional) is for tests; preferences persist per browser.
 * S24: collapsible Inspector (right rail), hideable minimap, resizable request trace — all three
 * persisted with the other view preferences.
 */
export function AppShell({
  autosave,
  simulate = true,
  uiStore,
  cloud,
  topBanner,
}: {
  autosave?: Autosave;
  simulate?: boolean;
  uiStore?: UiStore;
  cloud?: SysDrawCloudServices;
  topBanner?: ReactNode;
} = {}) {
  const [ui] = useState(() => uiStore ?? createUiStore());
  useThemeEffect(ui);
  useSimulationRunner(simulate);
  // S15: request trace — the canvas shows it, this runner fills it from the engine.
  const [traceStore] = useState(createTraceStore);
  useTraceRunner(traceStore);
  // S16: security overlay + threat review — the canvas shows it, this runner fills it.
  const [securityStore] = useState(createSecurityStore);
  useSecurityRunner(securityStore);
  // S19: design review (registry rules + simulation findings) — the canvas shows it.
  const [reviewStore] = useState(createReviewStore);
  useReviewRunner(reviewStore);
  // S18: modes — the session of the open board and local progress.
  const [modeStore] = useState(createModeStore);
  const [progressStore] = useState(() => createProgressStore());
  useModeRunner(modeStore, progressStore);

  const [metricsOpen, setMetricsOpen] = useState(true);
  useAppShortcuts(ui, autosave, () => setMetricsOpen((o) => !o));
  const activeBoardId = useWorkspaceStore((s) => s.activeBoardId);
  const prefs = useStore(ui, (s) => s.prefs);
  const metricsSize = useMemo(
    () => ({ heightPx: prefs.metricsHeightPx, maximized: prefs.metricsMaximized }),
    [prefs.metricsHeightPx, prefs.metricsMaximized],
  );
  const traceSize = useMemo(
    () => ({ widthPx: prefs.traceWidthPx, expanded: prefs.traceExpanded }),
    [prefs.traceWidthPx, prefs.traceExpanded],
  );
  const { hideRef: inspectorHideRef, showRef: inspectorShowRef } = useCollapseFocus(
    prefs.inspectorCollapsed,
  );

  return (
    <UiStoreContext.Provider value={ui}>
      <NoticeProvider>
        <ModesProvider modeStore={modeStore} progressStore={progressStore}>
          <CanvasProvider
            traceStore={traceStore}
            securityStore={securityStore}
            reviewStore={reviewStore}
          >
            <div className="flex h-screen flex-col bg-[var(--bg-page)] text-[var(--text-primary)]">
              {topBanner}
              <ErrorBoundary name="Top bar" compact>
                <TopBar
                  autosave={autosave}
                  cloud={cloud}
                  metricsOpen={metricsOpen}
                  onToggleMetrics={() => setMetricsOpen((o) => !o)}
                />
              </ErrorBoundary>

              <div className="flex min-h-0 flex-1">
                {(prefs.projectsCollapsed || prefs.paletteCollapsed) && <LeftRail />}
                <aside
                  id="region-projects"
                  aria-label="Projects"
                  data-testid="region-projects"
                  data-collapsed={prefs.projectsCollapsed ? 'true' : undefined}
                  hidden={prefs.projectsCollapsed}
                  className="w-52 shrink-0 border-r border-[var(--border-hairline)] bg-[var(--bg-surface)]"
                >
                  <ErrorBoundary name="Projects" compact>
                    <ProjectSidebar onCollapse={() => ui.getState().setProjectsCollapsed(true)} />
                  </ErrorBoundary>
                </aside>

                <aside
                  id="region-palette"
                  aria-label="Component palette"
                  data-testid="region-palette"
                  data-collapsed={prefs.paletteCollapsed ? 'true' : undefined}
                  hidden={prefs.paletteCollapsed}
                  className="w-60 shrink-0 overflow-y-auto border-r border-[var(--border-hairline)] bg-[var(--bg-elevated)]"
                >
                  <PanelHeader title="Palette">
                    <button
                      type="button"
                      className={headerBtn}
                      onClick={() => ui.getState().setPaletteCollapsed(true)}
                      aria-label="Hide Palette"
                      title={`Hide Palette (${APP_SHORTCUT_KEYS.toggleLeftPanels} toggles left sidebars)`}
                    >
                      <ChevronLeft size={14} aria-hidden />
                    </button>
                  </PanelHeader>
                  <ErrorBoundary name="Palette" compact>
                    <Palette />
                  </ErrorBoundary>
                </aside>

                <div className="flex min-w-0 flex-1 flex-col">
                  <nav aria-label="Boards">
                    <ErrorBoundary name="Board tabs" compact>
                      <BoardTabs />
                    </ErrorBoundary>
                  </nav>
                  <div className="flex min-h-0 flex-1">
                    <main
                      id="board-canvas-region"
                      aria-label="Design canvas"
                      data-testid="region-canvas"
                      className="relative min-h-0 min-w-0 flex-1 bg-[var(--bg-page)]"
                    >
                      <ErrorBoundary name="Canvas" resetKey={activeBoardId}>
                        <BoardCanvas
                          minimap={prefs.minimapVisible}
                          onMinimapChange={(visible) => ui.getState().setMinimapVisible(visible)}
                        />
                      </ErrorBoundary>
                    </main>
                    <ErrorBoundary name="Side panel" resetKey={activeBoardId} compact>
                      <TracePanel
                        size={traceSize}
                        onSizeChange={(next) => {
                          const st = ui.getState();
                          st.setTraceWidth(next.widthPx);
                          st.setTraceExpanded(next.expanded);
                        }}
                      />
                      <SecurityPanel />
                      <FindingsPanel />
                      <ModePanelWithNotices />
                    </ErrorBoundary>
                  </div>

                  <section
                    aria-label="Metrics"
                    data-testid="region-metrics"
                    className="shrink-0 border-t border-[var(--border-hairline)] bg-[var(--bg-elevated)]"
                  >
                    <ErrorBoundary name="Metrics" resetKey={activeBoardId}>
                      <MetricsDrawer
                        open={metricsOpen}
                        onOpenChange={setMetricsOpen}
                        size={metricsSize}
                        onSizeChange={(next) => {
                          const st = ui.getState();
                          st.setMetricsHeight(next.heightPx);
                          st.setMetricsMaximized(next.maximized);
                        }}
                      />
                    </ErrorBoundary>
                  </section>
                </div>

                <aside
                  id="region-inspector"
                  aria-label="Inspector"
                  data-testid="region-inspector"
                  data-collapsed={prefs.inspectorCollapsed ? 'true' : undefined}
                  hidden={prefs.inspectorCollapsed}
                  className="w-72 shrink-0 overflow-y-auto border-l border-[var(--border-hairline)] bg-[var(--bg-elevated)]"
                >
                  <PanelHeader title="Inspector">
                    <button
                      ref={inspectorHideRef}
                      type="button"
                      className={headerBtn}
                      onClick={() => ui.getState().setInspectorCollapsed(true)}
                      aria-label="Hide Inspector"
                      aria-expanded
                      aria-controls="region-inspector"
                      title={`Hide Inspector (${APP_SHORTCUT_KEYS.toggleRightPanel})`}
                      data-testid="inspector-hide"
                    >
                      <ChevronRight size={14} aria-hidden />
                    </button>
                  </PanelHeader>
                  <ErrorBoundary name="Inspector" resetKey={activeBoardId}>
                    <Inspector />
                  </ErrorBoundary>
                </aside>
                {prefs.inspectorCollapsed && <RightRail showRef={inspectorShowRef} />}
              </div>
            </div>
            <Overlays
              autosave={autosave}
              trace={traceStore}
              security={securityStore}
              review={reviewStore}
            />
          </CanvasProvider>
        </ModesProvider>
      </NoticeProvider>
    </UiStoreContext.Provider>
  );
}

/** App-level keys (Ctrl/⌘+K, ?, sidebar & drawer toggles, Ctrl/⌘+S); canvas handles its own. */
function useAppShortcuts(
  ui: UiStore,
  autosave: Autosave | undefined,
  onToggleMetrics: () => void,
) {
  const toggleMetricsRef = useRef(onToggleMetrics);
  useEffect(() => {
    toggleMetricsRef.current = onToggleMetrics;
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const hit = appShortcutFor(e, isTextField(e.target));
      if (!hit) return;
      const st = ui.getState();
      // While a dialog is open only its own keys apply (Ctrl/⌘+K still toggles the palette).
      if ((st.commandPaletteOpen || st.shortcutsOpen) && hit !== 'commandPalette') return;
      switch (hit) {
        case 'commandPalette':
          e.preventDefault();
          st.setCommandPaletteOpen(!st.commandPaletteOpen);
          break;
        case 'shortcuts':
          e.preventDefault();
          st.setShortcutsOpen(true);
          break;
        case 'toggleLeftPanels':
          e.preventDefault();
          st.toggleLeftPanels();
          break;
        case 'toggleRightPanel':
          e.preventDefault();
          st.toggleInspector();
          break;
        case 'toggleBothSidebars':
          e.preventDefault();
          st.toggleBothSidebars();
          break;
        case 'toggleMetrics':
          e.preventDefault();
          toggleMetricsRef.current();
          break;
        case 'save':
          if (!autosave) return;
          e.preventDefault();
          void autosave.flush();
          break;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [ui, autosave]);
}

/** The command palette and the shortcut sheet (modal; rendered above the shell). */
function Overlays(props: {
  autosave: Autosave | undefined;
  trace: ReturnType<typeof createTraceStore>;
  security: ReturnType<typeof createSecurityStore>;
  review: ReturnType<typeof createReviewStore>;
}) {
  const ui = useUiStoreApi();
  const paletteOpen = useUiStore((s) => s.commandPaletteOpen);
  const shortcutsOpen = useUiStore((s) => s.shortcutsOpen);
  return (
    <>
      {paletteOpen && <CommandPaletteHost {...props} />}
      {shortcutsOpen && <ShortcutSheet onClose={() => ui.getState().setShortcutsOpen(false)} />}
    </>
  );
}

function CommandPaletteHost(props: {
  autosave: Autosave | undefined;
  trace: ReturnType<typeof createTraceStore>;
  security: ReturnType<typeof createSecurityStore>;
  review: ReturnType<typeof createReviewStore>;
}) {
  const ui = useUiStoreApi();
  const board = useBoardStoreApi();
  const workspace = useWorkspaceStoreApi();
  const simulation: SimulationStore = useSimulationStoreApi();
  const { show } = useNotice();
  // Built once per opening: titles reflect the state at that moment (e.g. "Collapse …").
  const [commands] = useState(() =>
    buildCommands({
      board,
      workspace,
      simulation,
      ui,
      registry,
      trace: props.trace,
      security: props.security,
      review: props.review,
      ...(props.autosave ? { autosave: props.autosave } : {}),
      notify: (text, kind = 'info') => show({ kind, text }),
    }),
  );
  return (
    <CommandPalette
      commands={commands}
      onClose={() => ui.getState().setCommandPaletteOpen(false)}
    />
  );
}

const railBtn =
  'flex h-8 w-8 items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--accent)] transition-[background-color,color] duration-150 cursor-pointer';

const headerBtn =
  'inline-flex h-6 w-6 items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--accent)] transition-[background-color,color] duration-150 cursor-pointer';

/**
 * S21: the rail the side panels collapse into (shown only while one is collapsed, so collapsing
 * gives the canvas room instead of costing it): one button per collapsed panel to bring it back,
 * plus "expand both".
 */
function LeftRail() {
  const ui = useUiStoreApi();
  const projectsCollapsed = useUiStore((s) => s.prefs.projectsCollapsed);
  const paletteCollapsed = useUiStore((s) => s.prefs.paletteCollapsed);
  return (
    <nav
      aria-label="Collapsed panels"
      data-testid="left-rail"
      className="flex w-10 shrink-0 flex-col items-center gap-2 border-r border-[var(--border-hairline)] bg-[var(--bg-surface)] py-2"
    >
      {projectsCollapsed && paletteCollapsed && (
        <button
          type="button"
          className={railBtn}
          onClick={() => ui.getState().toggleLeftPanels()}
          aria-label="Show both side panels"
          title={`Show both side panels (${APP_SHORTCUT_KEYS.toggleLeftPanels})`}
        >
          <PanelLeftOpen size={15} aria-hidden />
        </button>
      )}
      {projectsCollapsed && (
        <RailButton
          label="Show Projects"
          shortLabel="Projects"
          controls="region-projects"
          onClick={() => ui.getState().setProjectsCollapsed(false)}
        >
          <FolderTree size={14} aria-hidden />
        </RailButton>
      )}
      {paletteCollapsed && (
        <RailButton
          label="Show Palette"
          shortLabel="Palette"
          controls="region-palette"
          onClick={() => ui.getState().setPaletteCollapsed(false)}
        >
          <Shapes size={14} aria-hidden />
        </RailButton>
      )}
    </nav>
  );
}

/**
 * S24: keeps keyboard focus when a panel collapses or expands — the button that was clicked goes
 * away, so focus moves to the one that undoes it (only if focus was actually lost).
 */
function useCollapseFocus(collapsed: boolean) {
  const hideRef = useRef<HTMLButtonElement>(null);
  const showRef = useRef<HTMLButtonElement>(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    // Lost = on <body>, detached, or still on something inside a now-hidden region (the button
    // that was just clicked, in browsers that don't blur hidden elements).
    const active = document.activeElement;
    const lost =
      !active || active === document.body || !active.isConnected || !!active.closest('[hidden]');
    if (lost) (collapsed ? showRef : hideRef).current?.focus();
  }, [collapsed]);
  return { hideRef, showRef };
}

/**
 * S24: the rail the Inspector collapses into (right edge, shown only while it is collapsed): one
 * button that brings it back, labelled so it is easy to spot.
 */
function RightRail({ showRef }: { showRef: RefObject<HTMLButtonElement | null> }) {
  const ui = useUiStoreApi();
  return (
    <nav
      aria-label="Collapsed right panel"
      data-testid="right-rail"
      className="flex w-10 shrink-0 flex-col items-center gap-1 border-l border-[var(--border-hairline)] bg-[var(--bg-surface)] py-2"
    >
      <button
        ref={showRef}
        type="button"
        className={railBtn}
        onClick={() => ui.getState().setInspectorCollapsed(false)}
        aria-label="Show Inspector"
        aria-expanded={false}
        aria-controls="region-inspector"
        title={`Show Inspector (${APP_SHORTCUT_KEYS.toggleRightPanel})`}
        data-testid="inspector-show"
      >
        <PanelRightOpen size={15} aria-hidden />
      </button>
      <span
        aria-hidden
        className="mt-1.5 text-[11px] font-medium text-[var(--text-muted)] [writing-mode:vertical-rl]"
      >
        Inspector
      </span>
    </nav>
  );
}

function RailButton(props: {
  label: string;
  shortLabel?: string;
  controls: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      className="flex w-8 flex-col items-center gap-1 rounded-md py-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--accent)] transition-[background-color,color] duration-150 cursor-pointer"
      onClick={props.onClick}
      aria-label={props.label}
      aria-expanded={false}
      aria-controls={props.controls}
      title={props.label}
    >
      {props.children}
      {props.shortLabel && (
        <span aria-hidden className="text-[10px] font-medium [writing-mode:vertical-rl]">
          {props.shortLabel}
        </span>
      )}
    </button>
  );
}

function isMac(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)
  );
}

/** S21: top-bar entry points for the command palette and the shortcut sheet. */
function CommandButtons() {
  const ui = useUiStoreApi();
  return (
    <>
      <button
        type="button"
        data-testid="open-command-palette"
        onClick={() => ui.getState().setCommandPaletteOpen(true)}
        title={`Search commands and components (${APP_SHORTCUT_KEYS.commandPalette})`}
        className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 text-xs text-[var(--text-muted)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent)] transition-[border-color,color] duration-150 cursor-pointer"
      >
        <Search size={13} aria-hidden />
        <span className="hidden 2xl:inline">Search</span>
        <kbd className="rounded border border-[var(--border-hairline)] bg-[var(--bg-page)] px-1 py-0.5 font-mono text-[10px] leading-none text-[var(--text-muted)]">
          {isMac() ? '⌘K' : 'Ctrl K'}
        </kbd>
      </button>
      <button
        type="button"
        onClick={() => ui.getState().setShortcutsOpen(true)}
        aria-label="Keyboard shortcuts"
        title={`Keyboard shortcuts (${APP_SHORTCUT_KEYS.shortcuts})`}
        className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[var(--border-hairline)] bg-[var(--bg-page)] text-[var(--text-muted)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent)] transition-[border-color,color] duration-150 cursor-pointer"
      >
        <Keyboard size={15} aria-hidden />
      </button>
    </>
  );
}

const THEME_ICON = { light: Sun, dark: Moon, system: Monitor } as const;

function ThemeToggle() {
  const ui = useUiStoreApi();
  const theme = useUiStore((s) => s.prefs.theme);
  const Icon = THEME_ICON[theme];
  const next = theme === 'light' ? 'dark' : theme === 'dark' ? 'system' : 'light';
  return (
    <button
      type="button"
      data-testid="theme-toggle"
      data-theme-pref={theme}
      onClick={() => ui.getState().cycleTheme()}
      aria-label={`Theme: ${THEME_LABEL[theme]}. Switch to ${THEME_LABEL[next]}`}
      title={`Theme: ${THEME_LABEL[theme]} (click for ${THEME_LABEL[next]})`}
      className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[var(--border-hairline)] bg-[var(--bg-page)] text-[var(--text-muted)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent)] transition-[border-color,color] duration-150 cursor-pointer"
    >
      <Icon size={15} aria-hidden />
    </button>
  );
}

function TopBar({
  autosave,
  cloud,
  metricsOpen,
  onToggleMetrics,
}: {
  autosave?: Autosave | undefined;
  cloud?: SysDrawCloudServices | undefined;
  metricsOpen: boolean;
  onToggleMetrics: () => void;
}) {
  const ui = useUiStoreApi();
  const projectsCollapsed = useUiStore((s) => s.prefs.projectsCollapsed);
  const paletteCollapsed = useUiStore((s) => s.prefs.paletteCollapsed);
  const inspectorCollapsed = useUiStore((s) => s.prefs.inspectorCollapsed);
  const leftOpen = !projectsCollapsed || !paletteCollapsed;
  const activeBoardId = useWorkspaceStore((s) => s.activeBoardId);
  const projectName = useWorkspaceStore((s) => projectOfBoard(s.data, s.activeBoardId)?.name);
  const boardName = useWorkspaceStore((s) => s.data.boards[s.activeBoardId]?.name);
  const [shareOpen, setShareOpen] = useState(false);
  const { show } = useNotice();
  const javalabHref =
    sysdrawBasePath(typeof window !== 'undefined' ? window.location.pathname : '') === '/sysdraw'
      ? '/javalab'
      : null;
  const learningReturn =
    typeof window !== 'undefined'
      ? parseLearningReturn(
          window.location.search,
          (import.meta.env as Record<string, string | undefined>).VITE_LEARNING_APP_URL,
        )
      : null;

  return (
    <header
      data-testid="region-topbar"
      className="flex h-12 shrink-0 items-center gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3"
    >
      <LabsAppSwitcher
        active="sysdraw"
        siblingHref={javalabHref}
        learningReturn={learningReturn}
      />

      <span className="hidden h-4 w-px shrink-0 bg-[var(--border-hairline)] xl:block" aria-hidden />

      <span
        className="hidden min-w-0 max-w-44 truncate text-xs text-[var(--text-muted)] xl:inline 2xl:max-w-60"
        data-testid="board-title"
        title={projectName && boardName ? `${projectName} / ${boardName}` : boardName}
      >
        {projectName} / <span className="font-medium text-[var(--text-primary)]">{boardName}</span>
      </span>

      <div className="flex shrink-0 items-center gap-1">
        <ProblemsButton onNotice={show} />
        <ProblemBriefButton onNotice={show} />
        <ProgressButton />
        <EstimatorTopBarButton />
      </div>

      <div className="ml-auto flex shrink-0 items-center gap-1.5 text-xs text-[var(--text-muted)]">
        <ProviderSwitcher />
        <ModeSwitcher />
        {autosave && <SaveStatus autosave={autosave} />}
        <span className="mx-0.5 h-4 w-px bg-[var(--border-hairline)]" aria-hidden />
        <PanelLayoutToggles
          leftOpen={leftOpen}
          bottomOpen={metricsOpen}
          rightOpen={!inspectorCollapsed}
          onToggleLeft={() => ui.getState().toggleLeftPanels()}
          onToggleBottom={onToggleMetrics}
          onToggleRight={() => ui.getState().toggleInspector()}
        />
        <CommandButtons />
        {cloud?.backend && (
          <button
            type="button"
            data-testid="open-share-dialog"
            onClick={() => setShareOpen(true)}
            title="Share read-only link"
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-page)] px-2.5 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent)] transition-[border-color,color] duration-150 cursor-pointer"
          >
            <Share2 size={13} aria-hidden />
            <span className="hidden xl:inline">Share</span>
          </button>
        )}
        {cloud && <CloudAccountMenu auth={cloud.auth} sync={cloud.sync} />}
        <ThemeToggle />
      </div>
      {cloud && (
        <ShareBoardDialog
          open={shareOpen}
          onClose={() => setShareOpen(false)}
          auth={cloud.auth}
          backend={cloud.backend}
          scope="sysdraw"
          appPrefix="/sysdraw"
          boardId={activeBoardId}
          boardName={boardName ?? 'Untitled'}
          onBeforePublish={async () => {
            await autosave?.flush();
            await cloud.sync?.flush();
          }}
        />
      )}
    </header>
  );
}

function ModePanelWithNotices() {
  const { show } = useNotice();
  return <ModePanel onNotice={show} />;
}

function PanelHeader({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex h-9 items-center justify-between border-b border-[var(--border-hairline)] px-3">
      <h2 className="text-xs font-semibold tracking-[-0.01em] text-[var(--text-primary)]">
        {title}
      </h2>
      {children}
    </div>
  );
}

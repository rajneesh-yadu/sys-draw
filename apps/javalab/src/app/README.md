# app

Composition root: wires every module into the running app. May import any module (via `index.ts`).

- `mount.tsx` — `mount(el, { adapter?, delayMs?, runner? }) → unmount`, used by the host at `/javalab` and
  by `main.tsx` standalone. Opens the workspace (shared IndexedDB, scope `'javalab'`), opens the
  board in the URL, autosaves; falls back to an unsaved in-memory workspace without IndexedDB.
- `workspace/` — Zustand store over the core `workspaceKit` (`createWorkspaceStore`, actions return
  `DispatchResult`), `openWorkspace` / `startAutosave` (debounced, writes only changed boards),
  `WorkspaceContext`, `useWorkspace(selector)`.
- `shell/` — the layout: `ProjectsPanel` | `Palette` (Lessons, Patterns, LLD, Sandbox) | centre
  (`BoardTabs`, `CodePane` left, `DiagramPane` right, `BottomDrawer` with Memory, Sequence,
  Threads, Console, Tests, Findings) | `Inspector`. Panes owned by later sessions are placeholders
  that name the session.
- Runner (J10): `workspace/runs.ts` — `createRunsStore` (one run per board: phase, message,
  compiler output with the file contents it belongs to, main classes, test results),
  `runBoard(ctx, boardId, 'run' | 'trace' | 'test', { traceTest? })`, `compileDiagnosticsFor`,
  `mergeDiagnostics`, `RunnerContext`; `workspace/run-hooks.ts` — `useStartRun`, `useRunnerStatus`.
  `shell/RunBar.tsx` (Run / Trace / Test / Cancel, main class picker, status line with the offline
  guidance), `shell/RunnerStatus.tsx` (header dot). Store action `recordRun` saves `lastTrace` /
  `lastTests` on the board.
- LLD problems (J15): store actions `startProblem`, `updateProblem`, `confirmAnswers`,
  `startFollowUp`; `workspace/problem-runs.ts` — `runProblemTests(ctx, boardId, problem)`,
  `problemOf(board)`; `shell/ProblemColumn.tsx` (right column on problem boards, start dialog
  from the palette), `shell/ReferenceCompare.tsx`; `testing/lld.ts` — test kit that plays a problem
  with a reference solution (`solveWith`, `passingClient`, `evaluateBoard`).
- `record/cli.ts` — `runRecord(argv, deps)` behind `pnpm javalab:record` (scripts/record.mjs).
- `routes.ts` — `/javalab/board/<id>` URLs (`basePath`, `boardIdFromPath`, `boardPath`).
- Layout (J22): board field `shell` + store action `setShellLayout(boardId, patch)`;
  `shell/layout.ts` (`useShellLayout`, `clampSplit`, `moveTab`, `normalizeOrder`),
  `shell/Dock.tsx` (collapsible side dock: SysDraw-style header + icon rail), `shell/SplitPane.tsx` (Coding | Workflow divider),
  drag-to-reorder tabs in `shell/BottomDrawer.tsx`; layout shortcuts in `shell/shortcuts.ts` /
  `GlobalShortcuts.tsx`.
- `prefs.ts` — per-device UI prefs in localStorage `javalab.ui` (theme, drawer, palette section).

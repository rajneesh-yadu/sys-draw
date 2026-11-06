# app

Composition root: wires every module into the running app. May import any module (via `index.ts`).

- `mount.tsx` — `mount(el, { adapter?, delayMs? }) → unmount`, used by the host at `/javalab` and
  by `main.tsx` standalone. Opens the workspace (shared IndexedDB, scope `'javalab'`), opens the
  board in the URL, autosaves; falls back to an unsaved in-memory workspace without IndexedDB.
- `workspace/` — Zustand store over the core `workspaceKit` (`createWorkspaceStore`, actions return
  `DispatchResult`), `openWorkspace` / `startAutosave` (debounced, writes only changed boards),
  `WorkspaceContext`, `useWorkspace(selector)`.
- `shell/` — the layout: `ProjectsPanel` | `Palette` (Lessons, Patterns, LLD, Sandbox) | centre
  (`BoardTabs`, `CodePane` left, `DiagramPane` right, `BottomDrawer` with Memory, Sequence,
  Threads, Console, Tests, Findings) | `Inspector`. Panes owned by later sessions are placeholders
  that name the session.
- `routes.ts` — `/javalab/board/<id>` URLs (`basePath`, `boardIdFromPath`, `boardPath`).
- `prefs.ts` — per-device UI prefs in localStorage `javalab.ui` (theme, drawer, palette section).

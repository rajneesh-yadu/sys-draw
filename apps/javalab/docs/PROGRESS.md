# JavaLab — Progress

One handoff note per session, newest last. Read the latest note first.

## J01 — Scaffold JavaLab — 2026-11-06

Status: done
Changed:

- apps/javalab/ (new): package.json, tsconfig*.json, vite.config.ts, eslint.config.js (module
  boundaries table), index.html, CLAUDE.md, README.md; src/ modules core, registry (lessons,
  patterns, lld, rules, renderers, quizzes), editor, model, diagram, trace, views (memory,
  sequence, threads, collections, bytecode, console), runner-client, rules, problems, modes, app —
  each with index.ts + README.md; src/test/setup.ts.
- apps/javalab/docs/: ARCHITECTURE, DATA-MODEL, TRACE-AND-RUNNER, VIEWS, CURRICULUM, LLD-WORKFLOW,
  MODES-RULES, ROADMAP (split from docs/JAVALAB-SPEC.md, plus J01 notes on module boundaries,
  storage scope and URLs), PROGRESS.
- packages/platform: `createDexieAdapter(name, { scope })` (persistence/dexie-adapter.ts + tests),
  README, workspace/board.ts comment.
- apps/host: mounts `@repo/javalab/mount` at /javalab (apps.ts, package.json, tsconfig paths,
  src/javalab-mount.d.ts); removed the coming-soon placeholder; e2e smoke updated.
  Public APIs added/changed:
- platform: `createDexieAdapter(name?: string, options?: { scope?: string })`, `DexieAdapterOptions`.
  Unscoped = SysDraw's workspace, unchanged. A scoped adapter uses meta keys `<scope>:workspace` /
  `<scope>:ui`, tags its board rows with `scope`, and only reads/deletes/clears its own rows.
- javalab core: `SourceFileSchema`, `CodeBoardSchema`, `DiagramLayoutSchema`, `WorkspaceDocSchema`,
  `JAVA_VERSIONS`, `MODE_IDS`, `MIGRATIONS` (v0→v1), `CURRENT_SCHEMA_VERSION`, `workspaceKit`,
  `blankCodeBoard`, `STARTER_FILE`, `STORAGE_SCOPE = 'javalab'`, `decodeWorkspace`,
  `encodeWorkspace`, `encodeChanges`.
- javalab app: `mount(el, { adapter?, delayMs? }) → Promise<unmount>`, `createWorkspaceStore`,
  `openWorkspace`, `startAutosave`, `WorkspaceContext`, `useWorkspace`, routes
  (`/javalab/board/<id>`), UI prefs (`javalab.ui`).
  Registry entries added: none.
  Tests: 20 added (platform 2, javalab 18), all passing; host e2e smoke 3/3 passing in Chrome.
  Known gaps / follow-ups:
- Storage decision: JavaLab shares SysDraw's IndexedDB database but keeps its own workspace scope
  instead of mixing code boards into SysDraw's workspace (SysDraw would otherwise load, and on
  repair clear, code boards). The spec's "one workspace with both kinds" is realised as one
  database + shared `links` table; B01's `createCodeBoardFor` should write into scope `javalab`.
- `CodeBoard.layout` lives beside the board (workspace `layouts`, same row), see DATA-MODEL.md.
- The code pane is a plain textarea (edits save); Monaco in J04. Diagram, inspector details and
  drawer tabs are placeholders naming their session. Palette Lessons/Patterns/LLD are empty until
  J03. Runner dot is static "offline" until J10.
- No undo for file edits yet (J04 adds debounced undoable commands via the platform command bus).
- Module table: `core` added as an allowed dependency of every module (spec left it implicit).
  Next suggested session: J02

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

## J02 — Core schemas — 2026-11-06

Status: done
Changed:

- apps/javalab/src/core/schemas: new `source.ts`, `code-model.ts`, `trace.ts`, `registry.ts`;
  `board.ts` (SourceFile moved to source.ts, `lastTrace` / `lastTests` added); `index.ts`.
- apps/javalab/src/core: `migrations.ts` (v1→v2), `index.ts` (exports `fixtures`), README.md,
  new `fixtures/` (parking-lot.ts, counter-trace.ts, index.ts), new `schemas.test.ts`.
- apps/javalab/docs/DATA-MODEL.md: "Implementation notes (J02)" with every decision the spec left open.
  Public APIs added/changed:
- Schemas + types: CodeModel (`CodeModelSchema`, `TypeModelSchema`, `FieldModelSchema`,
  `MethodModelSchema`, `RelationSchema`, `RangeSchema`, `DiagnosticSchema`, `VisibilitySchema`);
  Trace (`TraceSchema`, `StepSchema`, `FrameSchema`, `HeapObjectSchema`, `ValueSchema`,
  `ThreadStateSchema`, `TraceRefSchema`, `TestResultSchema`, `TRACE_SNAPSHOT_INTERVAL`);
  registry (`LessonSchema`, `PatternSchema`, `LldProblemSchema`, `GuidedStepSchema`,
  `StepCheckSchema`, `RubricCheckSchema`, `RuleSchema`, `FindingSchema`, `RendererSchema`,
  `QuizSchema`, `LessonIdSchema`, `PatternIdSchema`, `LldProblemIdSchema`, `RuleIdSchema`,
  `RendererIdSchema`, `QuizIdSchema`, `RegistryIdSchema`); `SourceFilesSchema`, `FqnSchema`,
  `fileOfClass(fqn)`.
- `CodeBoard.lastTrace?: TraceRef`, `CodeBoard.lastTests?: TestResult[]`.
- `CURRENT_SCHEMA_VERSION` is now 2.
  Registry entries added: none (J03).
  Tests: 25 added (fixtures parse, readable failures for boards, code models, trace integrity,
  every registry kind, migration); `pnpm -r test` and `pnpm -r build` green.
  Known gaps / follow-ups:
- Trace diff semantics are now fixed (DATA-MODEL.md J02 notes): J08's player and J09's runner must
  follow them: snapshots use `stacks` for all threads, diffs replace one thread's `frames`.
- J09 needs a JSON Schema export of Trace: `z.toJSONSchema(TraceSchema)` covers the shape only;
  the replay checks (dangling refs, step numbers) are in `superRefine` and won't export.
  The runner should run the TS validator in its golden tests, or reimplement the checks.
- `parkingLotModel` is our best guess at J05's output (relation rules from the J05 prompt); J05
  may adjust the fixture rather than the parser where they disagree (e.g. call naming `Type.method`).
- `TraceRef.id` points at a trace store that doesn't exist yet (J10).
- Tests were run on a Linux copy of the repo: the Mac's node_modules has macOS-only native
  binaries (rolldown), so run `pnpm -r test` locally to double-check.
  Next suggested session: J03

## J03 — Registry kinds — 2026-11-06

Status: done
Changed:

- apps/javalab/src/registry: new `kit.ts`, `build.ts`, `registry.ts`, `palette.ts`, `registry.test.ts`;
  `index.ts`, README.md; each subfolder's `index.ts` (its own `import.meta.glob`) and README.md.
- Seed folders: `lessons/core/pass-by-value/`, `patterns/strategy/`, `lld/parking-lot/`,
  `rules/switch-on-type/` (entry.ts + files/**/*.java + trace.json where needed).
- apps/javalab/src/app/shell/Palette.tsx (registry lists, search, filter), src/app/mount.test.tsx.
  Public APIs added/changed:
- `defineLesson`, `definePattern`, `defineLldProblem`, `defineRule`, `defineRenderer`, `defineQuiz`,
  `registryKit`, `REGISTRY_KINDS`, `RegistryKind` (`'lesson' | 'pattern' | 'lldProblem' | 'rule' |
  'renderer' | 'quiz'`), `javaFiles(globResult, under = 'files') → SourceFile[]`.
- `buildRegistry(folders: RegistryFolder[]) → JavaLabRegistry` (platform `RegistryIndex` plus
  `lessons()`/`patterns()`/`lldProblems()`/`rules()`/`renderers()`/`quizzes()`, `folderOf(id)`,
  `loadTrace(id, path?) → Promise<Trace>`), `folderPathOf(id)`, `registry`, `REGISTRY_FOLDERS`.
- `allPaletteItems(registry, section)`, `filterPaletteItems(items, { query, group })`,
  `PALETTE_FILTERS`, `LESSON_TRACK_LABELS`, `PATTERN_CATEGORY_LABELS`, `PaletteItem`.
- `Palette` takes an optional `registry` prop (tests).
  Registry entries added: `lesson.core.pass-by-value`, `pattern.strategy`, `lld.parking-lot`,
  `rule.switch-on-type`.
  Tests: 15 added (14 registry, 1 palette UI); `pnpm -r test`, `pnpm -r build` and javalab lint green.
  Done-when verified by adding a probe lesson folder on disk (appeared in the palette list with no
  other edits), then removing it.
  Known gaps / follow-ups:
- Folder conventions are enforced at load: an entry must sit at the folder its id implies, and a
  named `trace` must exist beside it. Cross-references (`related`, `detect`, `suggestPattern`) must
  resolve (registry test), so content sessions link only to entries that exist.
- The two seed `trace.json` files are hand-written (valid Trace, files identical to the entry's
  code). J10 must re-record them with the runner; line numbers were checked by hand.
- Vite only accepts inline literal glob options, so each entry.ts spells out
  `{ query: '?raw', import: 'default', eager: true }`.
- Palette rows are not clickable yet: opening a lesson/pattern/problem belongs to Learn mode and
  the problem engine (J15, J20). Search/filter state is per section and not persisted.
- `lld.parking-lot` has empty steps/starter/tests/rubric (allowed by the schema); J15 fills them.
  `rule.switch-on-type.check` returns `[]` until J14.
- Kind key is `lldProblem` (so kit messages say `defineLldProblem`); the folder is still `lld/`.
- Tests ran on a Linux copy again (Mac node_modules has macOS-only rolldown binaries).
  Next suggested session: J04

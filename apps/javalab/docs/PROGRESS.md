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

## J04 — Code editor — 2026-11-06

Status: done
Changed:

- apps/javalab/src/editor: new `CodeEditor.tsx`, `FileTree.tsx`, `decorations.ts`, `paths.ts`,
  `java-text.ts`, `format.ts`, `stub-diagnostics.ts`, `editor.test.ts`, `monaco/` (`MonacoView.tsx`,
  `MonacoView.stub.tsx`, `setup.ts`, `types.ts`, `editor.css`); `index.ts`, README.md.
- apps/javalab/src/app/workspace/store.ts (file commands + per-board undo), new `store.test.ts`.
- apps/javalab/src/app/shell/CodePane.tsx (now the Monaco editor), new `CodePane.test.tsx`;
  AppShell.tsx (passes the resolved theme).
- apps/javalab/src/test/setup.ts (Monaco → textarea stub in all unit tests).
- apps/javalab/package.json (+ `@monaco-editor/react` ^4.7.0, `monaco-editor` ^0.57.0),
  vite.config.ts (`chunkSizeWarningLimit` for the lazy Monaco chunk); pnpm-lock.yaml.
  Public APIs added/changed:
- editor: `CodeEditor(props: CodeEditorProps)`, `FileTree`, `MonacoViewProps`; `markersFor`,
  `decorationsFor`, `toggleBreakpoint`, `errorCounts`, types `Breakpoint`, `EditorStep`, `MarkerSpec`,
  `DecorationSpec`; `buildFileTree`, `normalizeNewPath`, `pathProblem`, `newFileContent`, `packageOf`,
  `typeNameOf`, `folderOf`; `formatJava`; `scanJava`, `maskJava`, `renameTypeInFile`, `setPackage`,
  `declaredPackage`; `stubDiagnostics` (temporary).
- Workspace store: `history: Record<boardId, BoardHistory>`, `addFile(boardId, path, content?)`,
  `renameFile(boardId, from, to)`, `deleteFile`, `formatFile`, `toggleBreakpoint(boardId, file, line)`,
  `undo(boardId?)`, `redo(boardId?)`; selectors `canUndo(s, boardId?)`, `canRedo`; `TYPING_MERGE_MS`.
  `setFileContent` is now an undoable command. `createWorkspaceStore(initial, deps, clock?)`.
- `CodePane` takes `theme` and optional `currentStep`.
  Registry entries added: none.
  Tests: 27 added (16 editor pure, 7 store, 4 CodePane incl. the J-F1 acceptance check on a 5-file
  project); `pnpm -r test`, `pnpm -r build` and javalab lint green.
  Known gaps / follow-ups:
- Undo model: board-level history (Immer patches via platform `executeCommand`) covers typing
  (keystrokes < 1 s apart merge into one step), add/rename/delete/format. Monaco's own Ctrl+Z still
  undoes text inside the editor; the toolbar Undo/Redo is the board history. History is in memory only.
- Rename updates the type name inside the renamed file (declaration, constructors, self-uses) and
  its package line; other files are left broken on purpose (J-F1). Renaming a whole package folder
  is not supported yet.
- Breakpoints are stored by line and don't move when lines are inserted above them (J08 may want
  Monaco's tracked decorations to rewrite them).
- `stubDiagnostics` is regex-based (wildcard imports turn off unknown-type checks for that file).
  J05 should replace it with `CodeModel.diagnostics` in CodePane and delete the file.
- Formatter is the simple bracket-depth one, not prettier-plugin-java (switch/case bodies are not
  indented an extra level; chained calls get no continuation indent).
- Monaco was not opened in a real browser this session (no browser in the Linux VM): tests use the
  textarea stub. Check `pnpm dev` → /javalab: Java highlighting, red squiggles, gutter breakpoints,
  Cmd+S format. Monaco is a lazy ~4 MB chunk; the host build still prints its existing >1500 kB warning.
- Run `pnpm install` on the Mac (new deps; node_modules there has macOS binaries, tests ran on Linux).
  Next suggested session: J05

## J05 — Parser to CodeModel — 2026-11-06

Status: done
Changed:

- apps/javalab/src/model: new `syntax.ts`, `cst.ts`, `extract.ts`, `project.ts`, `types.ts`,
  `java-lang.ts`, `session.ts`, `protocol.ts`, `worker.ts`, `client.ts`, `fixtures/` (types.ts,
  index.ts, f01–f10), `model.test.ts`; `index.ts`, README.md (rules and conventions documented there).
- apps/javalab/src/app/workspace: new `code-model.ts` (`useCodeModel`), `index.ts` re-export.
- apps/javalab/src/app/shell/CodePane.tsx: diagnostics now come from the CodeModel.
- apps/javalab/src/editor: deleted `stub-diagnostics.ts` and its tests; `decorations.ts`
  (`markersFor` converts the inclusive range end to Monaco's exclusive end); `index.ts`, README.md.
- apps/javalab/package.json (+ `java-parser` ^3.0.1); pnpm-lock.yaml.
  Public APIs added/changed:
- model: `parseProject(files) → CodeModel`, `ModelSession.update(files) → CodeModel`,
  `createModelClient(opts?: { createWorker? }) → ModelClient { sync, parseSync, parse, dispose }`,
  `EMPTY_MODEL`, `parseTypeRef(text) → TypeRef`, `simpleName`, `elementOf`.
- app: `useCodeModel(files) → CodeModel`.
- editor: `stubDiagnostics` removed. `markersFor` end column is now `range.endColumn + 1` always.
  Registry entries added: none.
  Tests: 48 added in model (10 fixtures × 4 checks: schema-valid, types, relations, diagnostics;
  plus ranges, session cache/recovery, type refs, client coalescing, 2,000-line perf), 3 stub tests
  removed. `pnpm -r test`, `pnpm -r build` and javalab lint green. J-F1 check (CodePane) passes on
  the parser's diagnostics.
  Done-when: 10 fixtures give the expected types and relations; 2,820 lines parse in ~100 ms
  alone, ~150–175 ms while the whole monorepo's tests run (best of 3, budget 300 ms).
  Known gaps / follow-ups:
- `useCodeModel` creates one worker per hook instance. J06 should lift it into one provider per
  board so the diagram and the editor share a model (and one worker).
- The parser (~260 kB) is in the main javalab chunk as well as the worker, because `@/model`
  re-exports `parseProject` (needed by J14 rule fixtures) and java-parser has module side effects.
  Fix later with a separate main-thread entry for the client if bundle size matters.
- J-F2 says a `List<Spot>` field gives `1..*`; J05's rule (followed) gives `0..*`. J06/J07 should
  decide whether the diagram shows `1..*` for "never empty" collections (e.g. created and filled
  in the constructor).
- java-parser stops at the first syntax error per file, and for a missing `;` before `}` it
  points at the start of the declaration (`int x` → error on `int`). The file keeps its last good
  declarations meanwhile, so the diagram doesn't flicker.
- Name resolution is best effort (see model/README.md "Limits"): flattened block scopes, first
  overload wins, no generic substitution, lambda params untyped. `POST /parse` in the runner
  (JavaParser with symbol resolution) is the accurate fallback the spec mentions.
- Not checked in a real browser (no browser in the Linux VM): run `pnpm install` then `pnpm dev`,
  open /javalab and confirm the "javalab-parser" worker appears in DevTools and squiggles update.
- Tests ran on a Linux copy again (Mac node_modules has macOS-only binaries).
  Next suggested session: J06

## J06 — Class diagram — 2026-11-06

Status: done
Changed:

- apps/javalab/src/diagram: new `uml.ts`, `notation.ts`, `layout.ts`, `frames.ts`, `ClassDiagram.tsx`,
  `UmlNode.tsx`, `UmlEdge.tsx`, `Markers.tsx`, `fixtures/all-relations.ts`, `diagram.test.ts`,
  `ClassDiagram.test.tsx`; `index.ts`, README.md (notation table and rules there).
- apps/javalab/src/app/workspace: `store.ts` (`updateLayout`), `code-model.ts` (`BoardModelContext`,
  `useBoardModel`), new `BoardModelProvider.tsx`, new `code-links.ts`, `index.ts`.
- apps/javalab/src/app/shell: `DiagramPane.tsx` (real diagram), `CodePane.tsx` (shared model, reveal,
  cursor), `AppShell.tsx` (providers around code | diagram), `CodePane.test.tsx` (wrapped in the
  provider), new `DiagramPane.test.tsx`.
- apps/javalab/src/editor: `CodeEditor.tsx`, `monaco/types.ts`, `monaco/MonacoView.tsx`,
  `monaco/MonacoView.stub.tsx`, `index.ts`, README.md.
- apps/javalab/src/test/setup.ts (ResizeObserver / DOMMatrixReadOnly stubs for React Flow).
- apps/javalab/package.json (+ `@xyflow/react` ^12.12.0, `elkjs` ^0.12.1 — same versions as SysDraw);
  pnpm-lock.yaml.
  Public APIs added/changed:
- diagram: `ClassDiagram({ model, layout, onLayoutChange(patch), onReveal({ file, range }), cursor?, theme })`;
  `buildView(model, filter?) → { boxes, lines, packages }`, `toBox`, `shortType`, `findAtCursor`,
  `lineTarget`, `headerRange`, `boxSize`, `DEFAULT_FILTER`, `VISIBILITY_SYMBOL`;
  `layoutNewTypes(boxes, lines, layout)`, `layoutAll`, `elkPositions`, `unplaced`; `packageFrames`;
  `NOTATION`, `borderPoint`, `floatingEnds`; types `UmlBox`, `UmlMember`, `UmlLine`, `DiagramFilter`,
  `CodeTarget`, `DiagramCursor`.
- Workspace store: `updateLayout(boardId, patch: DiagramLayout)` (not undoable; no-op when unchanged).
- app: `BoardModelProvider` + `useBoardModel()` (one parse/worker per active board, shared by panes);
  `createCodeLinksStore`, `CodeLinksContext`, `useCodeLinks` (`cursor`, `reveal`, `setCursor`, `revealCode`).
- editor: `CodeEditorProps.reveal?: EditorReveal | null` (`{ file, range, nonce }`) and
  `onCursor?(path, line)`; `MonacoViewProps.select` / `onCursor`; type `EditorReveal` exported.
- `DiagramPane` takes `theme`.
  Registry entries added: none.
  Tests: 26 added (13 pure: boxes, filters, cursor lookup, notation, geometry, elk; 10 ClassDiagram DOM:
  parking-lot fixture at saved positions, compartments, all six line ends/dashes, labels and
  multiplicities, click-to-code, cursor highlight, collapse, filters, auto-layout of fresh and new
  types; 3 DiagramPane: layout survives a reload, unchanged layout is a no-op, code ⇄ diagram through
  the real panes). `pnpm -r test` (javalab 148), `pnpm -r build`, javalab lint and typecheck green.
  Done-when: parking-lot fixture renders (3 boxes, composition/aggregation/dependency with
  1 / 0..* / 0..1), and its layout (moved box + collapsed record) is identical after reopening the
  workspace, with no re-layout on open.
  Known gaps / follow-ups:
- Dragging is not exercised in tests (React Flow drag needs a real browser); `onNodeDragStop` writes
  rounded positions via `updateLayout`, which is tested. Check in `pnpm dev`: drag, reload, same place.
- Renaming a type changes its FQN, so the box loses its saved position and elk places it below the
  others; the stale layout entry is kept (harmless). J07 could carry the position over on rename.
- Multiplicity shown as the model gives it (`0..*` for `List<Spot>`). J-F2 says `1..*`; that check
  belongs to J07, which should decide whether "created and filled in the constructor" means `1..*`.
- Lines are straight between box borders (parallel lines spread apart); no orthogonal routing yet.
  elk's edge routes are ignored.
- Package frames are drawn for named packages only, from current node positions; nested packages get
  separate, possibly overlapping, frames.
- Filters (package, dependencies) are not saved; they reset on board switch.
- Clicking in the diagram focuses Monaco and selects the code; the caret then highlights the member,
  as intended.
- Not checked in a real browser (no browser in the Linux VM). Run `pnpm install` (new deps), then
  `pnpm dev` → /javalab: boxes, arrowheads in light/dark, drag + reload, click a member → code selected,
  move the caret → box highlighted. elkjs is a separate ~1.4 MB lazy chunk.
- Tests ran on a Linux copy again (Mac node_modules has macOS-only binaries).
  Next suggested session: J07

## J07 — Diagram-to-code editing (two-way sync) — 2026-11-06

Status: done
Changed:

- apps/javalab/src/model/codegen (new): `types.ts`, `plan.ts`, `locate.ts`, `imports.ts`, `text.ts`,
  `index.ts`, `codegen.test.ts`; `model/index.ts` (exports), `model/project.ts` (`1..*` rule),
  `model/fixtures/f05-ownership.ts` (shelves now `1..*`), `model/README.md` (code generator section).
- apps/javalab/src/diagram: new `EditDialogs.tsx`, `edit-forms.ts`, `edit-forms.test.ts`;
  `ClassDiagram.tsx` (onEdit/undo props, + Type, drag-to-connect, dialog host), `UmlNode.tsx`
  (+ button, ✎ per member, draw/drop handles), `index.ts`, `ClassDiagram.test.tsx`, README.md.
- apps/javalab/src/app/workspace/store.ts (`editFromDiagram`, per-board `ModelSession`), `store.test.ts`.
- apps/javalab/src/app/shell/DiagramPane.tsx (wires onEdit/undo/redo), `DiagramPane.test.tsx`.
  Public APIs added/changed:
- model: `editCode(files, edit, { session?, model? }) → EditResult`
  (`{ ok: true, label, files, changed, created, model } | { ok: false, reason }`); `applyEdits(src, edits)`;
  types `DiagramEdit` (`add-type`, `add-field`, `add-method`, `rename-member`, `delete-member`,
  `set-modifiers`, `add-relation`), `MemberRef`, `NewTypeKind`, `ParamSpec`, `DrawnRelationKind`,
  `DRAWN_RELATION_KINDS`, `EditOptions`, `EditResult`, `TextEdit`.
- Relation rule change: a composed collection whose elements are created with `new` and added in a
  constructor gets multiplicity `1..*` (was `0..*`). This settles the J05/J06 open question for J-F2.
- Workspace store: `editFromDiagram(boardId, edit): DispatchResult` — one undoable command per edit
  (all touched/created files together); refusals change nothing.
- diagram: `ClassDiagramProps.onEdit?(edit) → EditOutcome`, `onUndo?`, `onRedo?`, `canUndo?`, `canRedo?`
  (read-only without `onEdit`); `UmlNodeData` gains `editable`, `connecting`, `onAdd`, `onEditMember`;
  exports `EditDialog`, `DialogState`, `MemberTab`, `memberRefOf`, `parseParams`, `suggestRelation`,
  `RELATION_CHOICES`, `EditOutcome`, `RelationChoice`.
  Registry entries added: none.
  Tests: 28 added (17 codegen: exact output per op incl. records/enums/interfaces/imports/indentation,
  Java-rule refusals, syntax-error refusal, untouched files keep identity; 2 form helpers; 5 ClassDiagram
  editing DOM; 1 store undo/refusal; 3 DiagramPane two-way). `pnpm -r test` (javalab 176), `pnpm -r build`,
  javalab lint and typecheck green.
  Done-when (J-F2): code → diagram: typing `List<Spot> spots` filled with `new Spot()` in the constructor
  draws a composition labelled `spots` with `1..*`. Diagram → code: drawing a realization from
  HourlyFee to FeeStrategy writes `implements FeeStrategy` plus an `@Override` stub, the realization line
  appears, and one Undo removes both. Both through the real panes (`DiagramPane.test.tsx`).
  Known gaps / follow-ups:
- Drag-to-connect (right-edge dot → drop anywhere on a box) is not testable in jsdom; the same form
  is reached with the box's + button (tested). Check in `pnpm dev`: hover a box, drag the dot to another
  box, the relationship dialog opens with that target.
- Renames stay inside the declaring type: callers in other files, overriding methods and record accessor
  calls elsewhere are not renamed (the parser doesn't flag broken method calls yet; the runner's
  compiler will in J10). A field rename also renames same-named params/locals in that type (meaning kept);
  it is refused if the new name is already used anywhere in the type.
- Stubs match abstract methods by name + arity; generic parents are written `<Object>`.
- Editing a member and changing both name and modifiers is two undo steps (rename first).
- Interface member modifiers can't be changed from the diagram (implicit modifiers; done in code).
- New types get placed by elk below the others; renaming a type (file rename) still loses its position.
- The core `parkingLotModel` fixture is hand-written and still says `0..*` for `spots` (the parser now
  says `1..*`); no test compares them. Align it if a later session starts comparing.
- Not checked in a real browser (no browser in the Linux VM). Tests ran on a Linux copy again.
  Next suggested session: J08

## J08 — Replay traces (player, memory, console, object diagram) — 2026-11-06

Status: done
Changed:

- apps/javalab/src/trace: new `state.ts`, `navigate.ts`, `player.ts`, `types.ts`, `trace.test.ts`;
  `index.ts`, README.md.
- apps/javalab/src/views: new `PlayerBar.tsx`, `use-player.ts`, `format.ts`, `views.test.tsx`,
  `memory/model.ts`, `memory/MemoryView.tsx`, `console/ConsoleView.tsx`, `objects/` (new folder:
  `model.ts`, `ObjectDiagram.tsx`, `index.ts`, README.md); `index.ts`, `memory/index.ts`,
  `console/index.ts`, READMEs.
- apps/javalab/src/app/workspace: new `trace-sessions.ts`; `store.ts` (`createBoardFromFiles`), `index.ts`.
- apps/javalab/src/app/shell: `BottomDrawer.tsx` (player bar, Memory/Console tabs, "Open sample
  trace"), new `sample-trace.ts`, `CodePane.tsx` (current line from the board's player),
  `DiagramPane.tsx` (Classes | Objects tabs), `AppShell.tsx` (trace sessions provider, breakpoint
  sync), new `TraceDrawer.test.tsx`.
- apps/javalab/docs: TRACE-AND-RUNNER.md ("Player implementation notes (J08)"), ARCHITECTURE.md
  (views list).
  Public APIs added/changed:
- trace: `prepareTrace(trace) → PreparedTrace`, `stateAt(p, i, from?) → ExecState`, `snapshotBefore`,
  `collectableOf`, `compareHeapIds`, `stepOverTarget`, `stepOutTarget`, `continueTarget`,
  `reverseContinueTarget`, `nextCallTarget(p, i, method) → index | -1`, `isBreakpointHit`,
  `breakpointKeys`; `TracePlayer(trace, { timer?, at? })` with `seek`, `stepInto`, `stepBack`,
  `stepOver`, `stepOut`, `continue`, `reverseContinue`, `runToCall(method) → boolean`, `play`,
  `pause`, `toggle`, `setSpeed`, `setBreakpoints`, `subscribe`, `getSnapshot → PlayerSnapshot`,
  `dispose`; `PLAYER_SPEEDS`, `DEFAULT_SPEED`, types `ExecState`, `PreparedTrace`, `PlayerSnapshot`,
  `PlayerSpeed`, `PlayerTimer`, `Breakpoint`.
- views: `PlayerBar({ player, stale?, onClose? })`, `usePlayer(player | null)`,
  `MemoryView({ exec })`, `memoryModel(exec)`, `ConsoleView({ trace, exec })`,
  `ObjectDiagram({ exec })`, `objectDiagram(exec)`, `objectTitle`, `isProgramObject`,
  `shortClass`, `primitiveText`, `objectPreview`.
- app: `createTraceSessionsStore`, `TraceSessionsContext`, `useTraceSessionsStore`,
  `useBoardPlayer(boardId)`, `codeChangedSince(trace, files)`; workspace store
  `createBoardFromFiles(name, files)`. `BottomDrawer` takes `onError`; `CodePane.currentStep` now
  overrides the board's player position (tests) instead of being the only source.
  Registry entries added: none.
  Tests: 25 added (12 trace: rebuild equals forward replay at every step, snapshot crossing, clamping,
  collectable rules, over/out/continue/reverse targets, player + fake-timer playback, 50k-step perf;
  12 views: memory model, J-F4 arrows + greying, hover, J-F3, every step identical forwards/backwards,
  player bar, console, object diagram; 1 shell end-to-end). `pnpm -r test` (javalab 201), `pnpm -r build`,
  javalab lint and typecheck green.
  Done-when:
- J-F3: from step 22, ten "Step into" clicks then ten "Step back" clicks give a memory view and
  console identical to before (DOM compared with attributes sorted); also checked for all 40 steps.
- J-F4: at step 9 `a`→@2, `b`→@4; at step 10 (`b = a`) two arrows point to @2 and @4 is greyed
  ("collectable"), while its interned name "temp" stays in the String pool, not greyed.
  Known gaps / follow-ups:
- Traces live in memory only (one player per board, lost on reload; not closed when a board is
  deleted). `CodeBoard.lastTrace` is not written yet: J10 adds the trace store and Run/Trace.
- The only way to open a trace in the UI is the drawer's "Open sample trace" (the J02 counter
  fixture, copied into a new board). Lesson traces (`registry.loadTrace`) get opened by Learn mode
  (J20); J10 can reuse `TraceSessionsStore.open(boardId, trace)`.
- Editing code after tracing shows a "code changed" warning; the trace keeps playing on the old
  line numbers.
- Breakpoints still don't move when lines are inserted above them (J04 gap).
- Object diagram is fixed-grid SVG in `views/objects` (the diagram module may not import trace),
  not React Flow; boxes can't be dragged. JDK objects show as attribute values.
- Memory arrows are measured from the DOM; arrows between heap objects in the same band are plain
  curves and may cross boxes. No keyboard shortcuts for stepping yet (J21).
- "Run to next call of a method" exists on the player (`runToCall`) but has no UI yet (J11's
  sequence view is the natural place: click a lifeline call).
- Not checked in a real browser (no browser in the Linux VM). Check `pnpm dev` → /javalab →
  Memory tab → Open sample trace: arrows line up, hover highlights, scrubber, play, Objects tab.
- Tests ran on a Linux copy again (Mac node_modules has macOS-only binaries).
  Next suggested session: J09

## J09 — Java runner (runner/, Java 21, Maven) — 2026-11-06

Status: done, except running `mvn test` itself (Maven Central was unreachable here; see gaps)
Changed:

- runner/ (new): `pom.xml` (Jackson 2.18.2, JUnit 5.11.4 BOM, shade → `target/javalab-runner.jar`),
  `start.sh`, `README.md` (API, curl examples, recording rules, safety), `.gitignore`.
- runner/src/main/java/javalab/runner: `RunnerMain`, `http/RunnerServer` (JDK HttpServer on
  127.0.0.1:7071), `compile/InMemoryCompiler` + `CompileService`, `trace/Tracer` (JDI),
  `trace/HeapWalker`, `trace/TraceRecorder`, `trace/TypeNames`, `trace/TraceJob`,
  `trace/TraceService`, `junit/TestService`, `bytecode/BytecodeService`, `child/TraceMain`,
  `child/TestMain`, `ChildJvm`, `SourceFile`, `Limits`, `Json`, `Version`, `BadRequestException`.
- runner/src/test: `GoldenTraceTest`, `TraceBehaviourTest`, `TestServiceTest`,
  `CompileAndBytecodeTest`, `ServerTest`, `support/JsonSchema` (small draft-2020-12 validator),
  `support/Support`; resources `trace.schema.json` (exported), `golden/{counter,recursion,
string-pool,collections,parking-npe}/` (files, meta.json, trace.json).
- apps/javalab: new `src/core/schemas/trace-json-schema.ts` (+ export in `schemas/index.ts`), new
  `src/core/trace-json-schema.test.ts`, `package.json` script `schema:trace`;
  docs/TRACE-AND-RUNNER.md ("Runner implementation notes (J09)").
- Root: `package.json` scripts `runner` (`./runner/start.sh`) and `runner:test`; `.prettierignore`
  (runner/target, runner/src/test/resources).

Public APIs added/changed:

- HTTP (runner): `GET /health`; `POST /compile {files, javaVersion?}` →
  `{ok, diagnostics, classes, mainClasses}`; `POST /trace {files, mainClass?, args?, stdin?,
javaVersion?, limits?, renderHints?}` → `Trace`; `POST /test {files, tests: {visible, hidden},
javaVersion?, limits?, traceTest?, renderHints?}` → `{outcome, diagnostics, results, stdout,
stderr, trace?}`; `POST /bytecode {files, javaVersion?, classes?}` →
  `{ok, diagnostics, classes: [{className, file, javap}]}`. Diagnostic =
  `{file, line, column, endLine, endColumn, severity, message, code}`.
- javalab core: `traceJsonSchema(): Record<string, unknown>`, `TRACE_JSON_SCHEMA_PATH`.

Registry entries added: none.
Tests: Java 31 (5 golden traces; limits: step/time/output; stdin + args; deadlock cycle; worker
threads + locks; render hints; snapshot vs replay; temp cleanup; JUnit pass/fail/error/hidden/
timeout/@Disabled; trace of a failing test; compile diagnostics, javaVersion 17 vs 21, path
validation, runner libs invisible to user code; javap; HTTP routes, gzip, CORS, Origin and Host
checks; type names). javalab +7 (schema file up to date, 5 golden traces pass the full
`TraceSchema`). `pnpm -r test` (javalab 208), `pnpm -r build`, lint, typecheck green.
Done-when:

- Traces validate against `trace.schema.json` in every Java test; the golden traces and six extra
  traces (deadlock, producer/consumer with wait/notify, 2,600-step loop with snapshots, exception,
  stdin, compile error) also pass the app's full `TraceSchema` integrity checks.
- Every curl example in runner/README.md was run against a running runner (also from a single
  jar whose path has a space, like "AI Projects"): all return the documented JSON.
- `mvn test`: not run (see gaps). The same 31 tests pass when compiled with `javac --release 21
-Xlint:all` and run on the JUnit Platform launcher.

Known gaps / follow-ups:

- Run `cd runner && mvn test` once on the Mac (needs JDK 21 + Maven). Here Maven Central was
  blocked, so the tests ran against JUnit Platform 1.8.2 / Jupiter 5.8.2 (built from source) and
  Jackson 2.16.1 instead of the pom's 5.11.4 / 2.18.2; only stable APIs are used. If a golden
  trace differs on your JDK 21 build, check the diff and re-record with
  `mvn test -Dgolden.update=true`.
- Tracing speed: about 1–3 s per small program (JVM start + JDI round trips per step); a 10 s
  limit allows a few thousand steps. Changed objects are re-sent whole (a 50-element list in a
  loop ≈ 1 KB per step).
- Locks: only Java monitors (`synchronized`, `wait`) show in `holds`/lock steps;
  `java.util.concurrent` locks show only as thread states (J13). JDK-internal synchronized calls
  (e.g. `Thread.start`, `join`) also show acquire/release of their objects.
- `s.intern()` of a string not yet in the pool still shows `interned: false`.
- Output limit uses outcome `step-limit` + `error.type: 'OutputLimit'` (no enum value for it).
- No cancel endpoint yet: J10's "cancel run" can drop the fetch, but the run continues until its
  limit. A `POST /cancel` with a run id is a small addition.
- `pnpm runner` assumes a POSIX shell (macOS/Linux).
- Tested in the Linux cloud workspace (JDK 21.0.12); not yet on macOS.
  Next suggested session: J10

## J10 — Connect the UI to the runner — 2026-11-06

Status: done
Changed:

- src/runner-client (new code): `client.ts`, `protocol.ts`, `diagnostics.ts`, `status.ts`,
  `board-files.ts`, `record.ts`, `index.ts`, `README.md`, `runner-client.test.ts`.
- src/app: `workspace/runs.ts` + `runs.test.ts`, `workspace/run-hooks.ts`, `workspace/store.ts`
  (`recordRun`), `workspace/index.ts`; `shell/RunBar.tsx` + `RunBar.test.tsx`,
  `shell/RunnerStatus.tsx`, `shell/RunnerE2E.test.tsx`, `shell/AppShell.tsx`,
  `shell/BottomDrawer.tsx` (Tests tab), `shell/CodePane.tsx` (compiler markers), `shell/index.ts`,
  `shell/TraceDrawer.test.tsx` (waits for the lazy editor), `mount.tsx` (`runner` option),
  `record/cli.ts` + `cli.test.ts`, `README.md`.
- src/views/tests (new): `TestsView.tsx`, `test-ref.ts`, `index.ts`, `README.md`; views
  `index.ts`, `README.md`.
- src/registry: `recording.ts` (new), `build.ts` (`tracesNamedBy` exported internally),
  `index.ts`, `README.md`; re-recorded `lessons/core/pass-by-value/trace.json` (29 steps, narration
  steps remapped in `entry.ts`) and `patterns/strategy/trace.json` (45 steps).
- apps/javalab: `scripts/record.mjs` (new), `eslint.config.js` (Node globals for scripts/),
  docs/TRACE-AND-RUNNER.md ("Runner client and UI notes (J10)"). Root `package.json`: script
  `javalab:record`.

Public APIs added/changed:

- runner-client: `createRunnerClient(opts) → RunnerClient { health, compile, trace, test,
bytecode }`, `RunnerError { kind: 'offline' | 'http' | 'invalid-response' | 'aborted' }`,
  `isRunnerError`, `createRunnerMonitor(client, opts) → RunnerMonitor`, `toEditorDiagnostics`,
  `diagnosticSummary`, `splitTestFiles`, `isTestFile`, `recordTrace`, `traceJson`,
  `RecordingError`, `DEFAULT_RUNNER_URL`, `RUNNER_START_COMMAND`, response schemas.
- registry: `recordingTargets(registry)`, `targetsUnder(targets, folder)`, `RecordingTarget`.
- views: `TestsView({ results, onTrace?, busy? })`, `testRef`, `TestRow`.
- app: store `recordRun(boardId, { lastTrace?, lastTests? })`; `createRunsStore`, `runBoard(ctx,
boardId, kind, { traceTest? }) → { phase, tab? }`, `compileDiagnosticsFor`, `mergeDiagnostics`,
  `RunnerContext`, `useRunnerServices`, `useBoardRun`, `useStartRun`, `useRunnerStatus`;
  `mount(el, { runner? })`, `AppShell({ runner? })`, `ShellRunner`.
- CLI: `pnpm javalab:record <folder>... | --all [--main <class>] [--url <url>] [--dry-run]`.

Registry entries added: none (two traces re-recorded).
Tests: +35 (runner-client 13, runs 10, record CLI 6, run bar through the shell 5, real-runner E2E
1). javalab 243 with `JAVALAB_RUNNER_URL` set (242 + 1 skipped without it). `pnpm -r test`,
`pnpm -r build`, lint, typecheck and prettier green.
Done-when:

- J-F8: with the runner offline the dot is grey, Run says "start it with `pnpm runner`" and calls
  nothing, and the sample/recorded traces still play (RunBar.test.tsx). Lessons never call the
  runner.
- A Sandbox program traces end to end on the real runner (RunnerE2E.test.tsx, run here against
  the J09 runner on JDK 21): compile error → marker on line 3; Run → console "2 4 6"; Trace →
  Memory tab, stepping into `twice` shows its frame.
- `pnpm javalab:record --all` re-recorded both seeded traces; re-recording is byte-identical.

Known gaps / follow-ups:

- Run it on the Mac: `pnpm runner`, then `pnpm dev` → /javalab → Run / Trace / Test on a Sandbox
  board; and `JAVALAB_RUNNER_URL=http://127.0.0.1:7071 pnpm --filter @repo/javalab test RunnerE2E`.
  If your JDK records different steps, `pnpm javalab:record --all` and re-check the pass-by-value
  narration steps (0, 8, 9, 11, 14, 23, 25, 26).
- Run is a full trace (no plain "run" endpoint), so a long program hits the 10 s/50k-step limit
  sooner than a plain JVM would. A `/run` endpoint would make Run faster.
- Cancel only frees the UI; the runner finishes the program up to its limit (no `/cancel`).
- Traces from runs aren't persisted: after a reload the board shows nothing until you run again
  (it keeps `lastTrace`/`lastTests`). A Dexie trace store would fix it.
- Tests: only the board's own `*Test.java` files (visible). Hidden tests and the problem view are
  J15. The runner's `/test` still wasn't run here with the pom's JUnit 5.11 (Maven Central is
  blocked in this workspace); the Test button was tested with a fake runner.
- No UI for stdin or program args yet. Bytecode view (`client.bytecode`) has no UI yet.
- Not checked in a real browser (no browser here): check the run bar layout, the green/grey dot
  and that Chrome allows the page to call 127.0.0.1:7071 (the runner sends the CORS and
  private-network headers).
  Next suggested session: J11

## J11 — Sequence view — 2026-11-06

Status: done
Changed:

- src/views/sequence (new code): `model.ts`, `SequenceView.tsx`, `index.ts`, `README.md`,
  `sequence.test.tsx`; fixture `fixtures/index.ts`, `fixtures/parking-lot/files/parking/*.java`
  (Client, ParkingLot, Floor, ParkingSpot, Vehicle, Car, Truck, Ticket) and
  `fixtures/parking-lot/trace.json` (156 steps, recorded by the J09 runner on JDK 21).
- src/views: `index.ts` (exports sequence), `README.md`.
- src/app/shell: `BottomDrawer.tsx` (Sequence tab plays the board's trace, `h-72`, "Open sample
  trace" keeps the trace tab you are on), `TraceDrawer.test.tsx` (+1 test).
- docs/VIEWS.md ("Sequence view implementation notes (J11)").

Public APIs added/changed:

- views: `buildSequence(trace, { collapseJdk? }) → SequenceModel { lifelines, messages,
activations, threads, hiddenCalls }`, `messageAt(model, step) → row`, `stackLines(message)`,
  `SequenceView({ trace, index, onSeek? })`, `SEQUENCE_WINDOW` (300); types `Lifeline`,
  `SeqMessage` (`kind: 'call' | 'create' | 'return' | 'throw' | 'exception' | 'start'`),
  `Activation`, `MessageKind`, `SequenceModel`, `SequenceOptions`.

Registry entries added: none.
Tests: +18 (sequence model + view 17, Sequence tab through the shell 1). javalab 261 (260 + 1
skipped without `JAVALAB_RUNNER_URL`). lint, typecheck, prettier, `pnpm -r build` green.
`pnpm -r test` green except `model.test.ts › parses 2,000 lines in under 300 ms`, which also
fails on the J10 commit in this 2-CPU workspace when all packages test in parallel (passes alone:
244 ms); not touched here — worth checking on the Mac.
Done-when:

- J-F5: on the parking-lot reference solution's recorded run, `park(Car @9)` draws
  Client → ParkingLot → Floor → ParkingSpot (`canFit` on spot 101, then 102, then `assign` on 102)
  with return values `false`, `true`, `Ticket @12`, in order (sequence.test.tsx).
- Exceptions: the refused truck shows a red ✕ on ParkingLot with its stack and a red
  `throws IllegalStateException` arrow back to Client (the runner sends no return for unwound
  frames; the model pops them by stack depth); the runner's `parking-npe` golden trace shows the
  uncaught NPE on Main.
- Lifelines per object and per class (static), self-calls (`super(…)`), «create», found messages
  for other threads, JDK collapse, current-step marker, click / Enter → player seek (also through
  the shell: the editor line follows).

Known gaps / follow-ups:

- The parking-lot "reference solution" is a small fixture with a `Client` main, not J15's full
  solution with JUnit tests (JUnit couldn't run here: Maven Central is blocked; the runner was
  built with javac against Jackson 2.13.5 from source and its `/trace` used directly). When J15
  lands, record the "park car" test with `traceTest` and re-run the J-F5 check on it (the client
  lifeline will be the test class). Re-record command in `src/views/sequence/README.md`.
- Not checked in a real browser: check arrowheads (`context-stroke` markers need a current
  Chrome/Safari), the sticky lifeline header and scroll-to-current in the drawer.
- Very long traces draw a 300-message window around the current step, not the whole run; no
  zoom / "fold this activation" yet. Lifelines are never folded (a loop over 50 spots draws 50).
- Clicking a lifeline header doesn't select the object in the memory view or highlight code yet
  (only arrows seek).
- Exception detection after a throw is a heuristic (returns before the next line step are
  treated as exceptional exits). A `thrown: true` flag on return steps from the runner would make
  it exact.
- Next suggested session: J12

## J12 — Collection internals — 2026-11-06

Status: done
Changed:

- src/views/collections (new code): `common.ts`, `hash.ts`, `lists.ts`, `trees.ts`, `render.ts`,
  `env.ts`, `parts.tsx`, `Renderers.tsx`, `components.ts`, `CollectionBox.tsx`, `index.ts`,
  `README.md`, `collections.test.tsx`; fixtures `fixtures/index.ts` and 9 programs with recorded
  traces (`hashmap-treeify`, `hashmap-resize`, `hashset`, `arraylist`, `linkedlist`, `treemap`,
  `priorityqueue`, `arraydeque`, `concurrenthashmap`).
- src/registry/renderers: 8 entry folders, `README.md`.
- src/views/memory: `model.ts` (collections, hidden objects, `raw` option), `MemoryView.tsx`
  (renderers in the heap band, Raw fields toggle, per-collection raw/drawn, `prev`), `README.md`.
- src/views/index.ts (exports collections).
- src/app: `prefs.ts` (Collections drawer tab), `shell/BottomDrawer.tsx` (Collections tab, passes
  the previous step), `workspace/runs.ts` (render hints on Trace and traced tests),
  `record/cli.ts` (render hints when recording), `index.css` (`jl-flash` keyframes),
  `mount.test.tsx`, `workspace/runs.test.ts`.
- scripts/record-collection-fixtures.mjs (new).
- runner: `HeapWalker.java` (depth limit 128 inside render-hinted internals),
  `TraceBehaviourTest.java` (+1 test: 40-node LinkedList arrives whole), `README.md`.
- docs: VIEWS.md ("Collection renderers implementation notes (J12)"), TRACE-AND-RUNNER.md.

Public APIs added/changed:

- views: `renderCollection(heap, o) → RenderedCollection | null`, `renderCollections(heap, skip?)`,
  `renderHints() → string[]`, `rendererFor(o)`, `previous(exec, id)`,
  `collectionChange(cur, prev) → { changed, movedFrom, note }`, `NO_CHANGE`, `COLLECTION_MODELS`,
  `RENDERER_COMPONENTS`, `CollectionBox`, `CollectionsView({ exec, prev? })`,
  `CollectionEnvContext`, `inlineText`, `layoutTree`, `treeifyNote`, `TREEIFY_THRESHOLD`,
  `MIN_TREEIFY_CAPACITY`; model types `HashModel`, `ArrayListModel`, `LinkedListModel`,
  `ArrayDequeModel`, `TreeMapModel`, `PriorityQueueModel`, `CollectionModel`, `Slot`, `TreeLayout`.
- `memoryModel(exec, { raw?: 'all' | Set<id> })`; `MemoryModel` gains `hidden`, `hiddenGarbage`;
  `ObjectView.collection?`. `MemoryView({ exec, prev? })`.
- app: drawer tab `'collections'`.

Registry entries added: `renderer.hashmap`, `renderer.hashset`, `renderer.arraylist`,
`renderer.linkedlist`, `renderer.treemap`, `renderer.priorityqueue`, `renderer.arraydeque`,
`renderer.concurrenthashmap`.
Tests: +20 javalab (collections), +1 runner. javalab 280 (+1 skipped without
`JAVALAB_RUNNER_URL`), sysdraw 1380, platform 18, host 2; runner 32 (run with javac + the JUnit
launcher against the jars in your built `javalab-runner.jar`; Maven Central is blocked here).
lint, typecheck, prettier, `pnpm -r build` green. The 2,000-line parse perf test again failed
once when every package tested in parallel on this 2-CPU workspace and passed alone (202 ms).
Done-when:

- J-F6: `hashmap-treeify` — 2 to 8 colliding keys sit in one chain in bucket 7; the 9th turns it
  into a red-black tree bin (checked: root black, no red-red, equal black height) with note
  "Treeified: bucket 7…"; the same keys in a 16-bucket map make it double to 32 instead (note says
  why: fewer than 64 buckets). Plus resize 16 → 32 at the 13th entry with re-indexing checked at
  every step, and every other renderer's shape (collections.test.tsx).
- Memory view uses the renderer when renderHint matches; "Raw fields" (all) and per-collection
  "raw fields" / "drawn" switch back and forth (tested). Seen in Chrome (headless, temporary
  preview page): treeify, resize, deque ring, heap, CHM TreeBin, HashSet all lay out correctly.
- Runner sends the needed internals: the existing hint mechanism covered every class; the depth
  limit was the gap (fixed, tested). Re-recording the two seeded registry traces with hints gives
  identical files (they have no collections).

Known gaps / follow-ups:

- On your Mac: `mvn -f runner/pom.xml test` (then `pnpm runner`, Trace a Sandbox program with a
  HashMap and open the Memory and Collections tabs). The goldens didn't change.
- No lesson uses the renderers yet: J17's collections lessons (HashMap internals, ArrayList vs
  LinkedList, TreeMap, PriorityQueue…) can copy the fixture programs and record with
  `pnpm javalab:record` (hints are automatic).
- "Resize animation" is a per-step highlight (amber flash on changed values, "was [i]" on moved
  entries, a note), not entries sliding between buckets.
- ConcurrentHashMap forwarding nodes only appear if a step lands mid-resize, which a
  single-threaded trace never does (the transfer runs inside `put`); the model and drawing handle
  them but no fixture shows one. A J13 multi-thread lesson could.
- Hidden objects: values drawn inside a collection (e.g. `Key(3)`) are hidden from the heap band
  unless something else visible points at them; mutating such a key after insertion is still
  visible (the text updates) but has no separate box — use Raw fields for that lesson.
- Not drawn yet: LinkedHashMap's before/after order (drawn as a HashMap), TreeMap with a
  comparator shows the comparator as a reference only, `IdentityHashMap`, `EnumMap`, `CopyOnWriteArrayList`.
- Fixture traces total ~0.8 MB (the treeify one is 404 steps: `hashCode` calls are traced).
  Next suggested session: J13

## J13 — Concurrency visualisation — 2026-11-06

Status: done
Changed:

- src/views/threads (new code): `model.ts`, `ThreadsView.tsx`, `colors.ts`, `index.ts`,
  `README.md`, `threads.test.tsx`; fixtures `fixtures/index.ts` and 5 programs with recorded
  traces (`deadlock`, `lock-ordering`, `lost-update`, `check-then-act`, `producer-consumer`).
- src/views/memory: `model.ts` (per-thread holds / waitingOn / deadlocked, `monitor` on objects),
  `MemoryView.tsx` (lock lines under each thread, red when deadlocked; 🔒 monitor badge),
  `index.ts`.
- src/views/index.ts (exports threads).
- src/app/shell: `BottomDrawer.tsx` (Threads tab shows the view; without a trace it offers the
  five recorded examples), `TraceDrawer.test.tsx` (+1 shell test).
- scripts/record-collection-fixtures.mjs (`--threads` re-records the thread fixtures).
- runner: `TraceBehaviourTest.java` (+2 tests: wait/notify WAITING → BLOCKED → RUNNABLE with
  release-then-wait events; two workers interleave and `join()` waits on the Thread object that
  carries the thread's name).
- docs: VIEWS.md ("Threads view implementation notes (J13)").

Public APIs added/changed:

- views: `threadsTimeline(trace) → { steps, lanes, markers, deadlocks }`,
  `threadsAt(exec) → { threads, locks, graph }`, `waitForGraph(threads, heap?) → { edges, cycles,
deadlocked, stuck }`, `deadlockAt(timeline, step)`, `laneStateAt(lane, step)`,
  `lockLabel(heap, id)`, `describeDeadlock(span, names, label)`,
  `ThreadsView({ trace, exec, onSeek? })`, `STATE_COLORS`, `THREAD_EXAMPLES`,
  `loadThreadExample(id) → Promise<Trace>`; types `ThreadLane`, `StateRun`, `StepRun`,
  `LockMarker`, `LockEventKind`, `DeadlockSpan`, `ThreadsTimeline`, `WaitEdge`, `WaitForGraph`,
  `LockRow`, `ThreadRow`, `ThreadsAt`, `ThreadStateName`, `ThreadExample`, `ThreadExampleId`.
- memory: `ThreadView` gains `holds`, `waitingOn?`, `deadlocked`; `ObjectView.monitor?:
MonitorView { owner?, blocked, waiting }`.

Registry entries added: none (the fixtures are view fixtures; J17's concurrency lessons can copy
them and record with `pnpm javalab:record`).
Tests: +14 javalab (threads model/view/memory + shell), +2 runner. javalab 294 (+1 skipped
without `JAVALAB_RUNNER_URL`; 295 with the runner on), sysdraw 1380, platform 18, host 2; runner
34 (javac + JUnit launcher against the jars in your built `javalab-runner.jar`; Maven Central is
blocked here). lint, typecheck, prettier, `pnpm -r build` green.
Done-when:

- J-F7: the deadlock example (`transfer(accountA, accountB)` vs `transfer(accountB, accountA)`)
  ends with both transfer threads BLOCKED; the view shows a red banner ("transfer-A-to-B waits
  for Deadlock.accountB, held by transfer-B-to-A; …"), red boxes on both lanes only, two red
  wait-for arrows forming the cycle (main's dashed `join()` arrow is grey, main is "stuck behind
  the deadlock"), and both rows marked deadlocked. Tested, and seen in Chrome (headless, the
  built host app).
- Lanes coloured by state, acquire/wait/release markers (click → seek), "who holds what" table
  at the current step, per-thread stacks with locks in the memory view: tested.
- Race fixtures: lost update (both workers read `count` before either writes; prints
  `count = 2 (expected 4)`) and check-then-act (both pass the check before either books seat A7).
- Runner: monitor events and states were already recorded correctly; two new tests pin down
  the behaviour the view relies on.

Known gaps / follow-ups:

- On your Mac: `mvn -f runner/pom.xml test` (34 tests). Then open the Threads tab on a board with
  no trace and try the examples, or Trace your own multi-threaded program.
- `java.util.concurrent` locks (ReentrantLock, semaphores, BlockingQueue) show only as
  WAITING/TIMED_WAITING states with no lock, so no wait-for edges or deadlock detection for them.
  The runner would need to report `LockSupport.park` blockers (e.g. the `parkBlocker` field) as
  `waitingOn`, and AQS owners as `holds`.
- Thread lists are sent when something changes, so very short states can be missed (worker-b's
  20 ms sleep in the lost-update trace shows as RUNNABLE). The "ran this step" ticks are exact.
- Thread recordings depend on scheduling: re-recording can change step counts and heap ids
  (tests check behaviour, not exact steps); re-run `threads.test.tsx` after re-recording.
- A `volatile`/happens-before lesson isn't traceable line by line (visibility needs JIT-level
  effects); J17 should teach it as a labelled illustration.
- Collections drawn by a renderer don't show the monitor badge (Raw fields does).
- Next suggested session: J14

## J14 — Design review — 2026-11-06

Status: done
Changed:

- core: `schemas/code-model.ts` (`BodyModelSchema`, optional `MethodModel.body`,
  `FieldModel.volatile`), `schemas/registry.ts` (optional `Rule.fixtures`, principle `oop`).
- model: `body.ts` (new: body facts), `extract.ts` (volatile, synchronized), `project.ts`
  (computes `method.body`), `body.test.ts` (new), README.
- registry/rules: `rule-kit.ts` (new helpers), `switch-on-type/` implemented, 11 new rule folders
  (`god-class`, `refused-bequest`, `fat-interface`, `new-in-high-level`, `public-mutable-field`,
  `equals-without-hashcode`, `mutable-static-state`, `unsafe-singleton`, `inheritance-for-reuse`,
  `anemic-domain`, `catch-all-exception`), each `entry.ts` + `files/failing` + `files/passing`; README.
- rules (new code): `engine.ts`, `patterns.ts`, `review.ts`, `index.ts`, `fixtures/patterns.ts`,
  `rules.test.ts`, README.
- diagram: `overlay.ts` (new), `UmlNode.tsx` (role chip/ring, dimming, finding badge),
  `ClassDiagram.tsx` (`overlay`, `badges` props, legend; StrictMode layout fix), `index.ts`, tests, README.
- app: `workspace/BoardModelProvider.tsx` (runs the review), `workspace/code-model.ts`
  (`BoardReviewContext`, `useBoardReview`), `workspace/code-links.ts` (`overlay`, `setOverlay`),
  `shell/FindingsPanel.tsx` (new), `shell/BottomDrawer.tsx` (Findings tab + count),
  `shell/DiagramPane.tsx` (Patterns selector, overlay, badges), `shell/AppShell.tsx` (drawer moved
  inside the model/links providers), `shell/Findings.test.tsx` (new).
- docs: DATA-MODEL.md (Rule.fixtures, Finding, body facts), MODES-RULES.md (implementation notes).

Public APIs added/changed:

- rules: `reviewModel(model, rules?) → Review { findings, patterns, errors }`, `EMPTY_REVIEW`,
  `runRules(model, rules?) → { findings, errors }`, `compareFindings`, `errorFindings`,
  `findingLines`, `detectPatterns(model) → PatternMatch[]`, `confidenceOf`, `PATTERN_ROLES`,
  `PATTERN_NAMES`, `DETECTED_PATTERNS`, `MIN_SCORE`; types `PatternMatch`, `PatternRole`,
  `DetectedPattern`, `Confidence`, `RuleRun`, `Review`.
- core: `BodyModelSchema`/`BodyModel`; `MethodModel.body?`, `FieldModel.volatile?`,
  `Rule.fixtures?: { failing, passing, expect: 'path:line'[] }`.
- diagram: `ClassDiagram` props `overlay?: DiagramOverlay | null`, `badges?: DiagramBadges`;
  `overlayFrom`, `badgesFrom`, `TONE_CLASSES`, `BADGE_CLASSES`, types `DiagramOverlay`,
  `DiagramBadges`, `OverlayTone`, `BadgeSeverity`.
- app/workspace: `useBoardReview()`, `BoardReviewContext`; code-links `overlay`, `setOverlay(boardId, key | null)`.

Registry entries added: `rule.god-class`, `rule.refused-bequest`, `rule.fat-interface`,
`rule.new-in-high-level`, `rule.public-mutable-field`, `rule.equals-without-hashcode`,
`rule.mutable-static-state`, `rule.unsafe-singleton`, `rule.inheritance-for-reuse`,
`rule.anemic-domain`, `rule.catch-all-exception` (and `rule.switch-on-type` is now real).
Tests: +81 javalab (rules 66, body facts 9, diagram 5, shell 1). javalab 375 (+1 skipped without
`JAVALAB_RUNNER_URL`), sysdraw 1380, platform 18, host 2. lint, typecheck, prettier, builds green.
Done-when:

- J-F9: `switch (vehicle.type())` over `VehicleType { CAR, BIKE, TRUCK, EV }` in
  `FeeCalculator.calculate` gives a `rule.switch-on-type` warning (OCP) at the switch line, naming
  the cases, with `suggestPattern: 'pattern.strategy'`; the Findings row shows "Suggested
  refactor: Strategy" with the pattern's intent; the registry's Strategy example has no such
  finding and is detected as Strategy (high). Tested in `rules.test.ts` and through the shell
  (`Findings.test.tsx`: count badge, jump to `Main.java:17`, diagram badge, overlay on/off, fixing
  the code clears it). Seen in Chrome (headless, built host app): panel, badges and overlay.
- 12 rules, each with failing/passing fixtures giving exactly the expected `path:line` findings;
  pattern detection for Strategy, State, Observer, Singleton, Decorator, Factory (+ Factory
  Method), Builder with score/confidence/evidence, plus a look-alike fixture with no matches.

Known gaps / follow-ups:

- **Fixed a J06 bug on the way:** under React StrictMode (the shell in `pnpm dev`) the class
  diagram never placed boxes, because the `mounted` ref was cleared by StrictMode's simulated
  unmount and never set back (auto-layout results were dropped). Production builds were unaffected,
  which is why the earlier Chrome checks (built app) looked fine. Regression test added.
- Rules are heuristics on syntax: names matter (`*Service` for DIP, `*Type` enums for
  switch-on-type, `*Dto` exemptions for anemic-domain); calls through untyped lambdas or `var` of
  a method result are not resolved. Thresholds live at the top of each `entry.ts`.
- Only `pattern.strategy` exists, so it is the only `suggestPattern` link; J18 can add
  `suggestPattern` / `Pattern.detect` links as the other pattern entries land. `PatternMatch.patternId`
  already names them (`pattern.factory` → `pattern.factory-method`).
- Findings are not yet editor markers (only panel + diagram badges); a later session could merge
  them into the editor's diagnostics as info squiggles.
- The review runs on the main thread in a `useMemo` (fast at fixture sizes; ~2,000-line perf not
  measured for rules). If it shows up in J21's perf pass, move `reviewModel` into the model worker
  (rules are pure and serialisable except `check` itself, so the worker would import the registry).
- The pattern legend sits bottom-right (a top-right legend covered the wrapped toolbar in a
  narrow pane); it can cover a box near the bottom edge, pan or turn it off.
- J15 can use `errorFindings` for `rules:no-errors`, `rule.<id>` rubric checks via `runRules`, and
  `detectPatterns` for `pattern:<slug>` checks and the `pattern-used` step check.
- Next suggested session: J15

## J15 — Problems with tests and rubric — 2026-11-06

Status: done
Changed:

- core: `schemas/registry.ts` (clarifying `options`, problem `actors`/`useCases` suggestions,
  `tests.concurrency`, follow-ups with `id`/`title`, reference `followUps`, step check
  `follow-ups`, rubric `followup-files:<n>[:<id>]` + id checks), `schemas/board.ts`
  (`ProblemProgress`, `CodeBoard.problem`, `Snapshot` type), `migrations.ts` (v2→v3),
  `schemas.test.ts`.
- registry: `kit.ts` (`javaFilesUnder`), `lld/parking-lot/entry.ts` (complete problem) +
  `files/` (starter, visible, hidden, concurrency, followups/{new-vehicle,monthly-pass,
  ev-charging}, reference/{rate-card,atomic-claim}/{base,followups/*}), `lld/README.md`;
  `rules/rule-kit.ts` (record-style accessors), `rules/god-class/entry.ts` (value types aren't
  dependencies).
- problems (new code): `files.ts`, `tests.ts`, `progress.ts`, `evaluate.ts`, `nouns.ts`,
  `ProblemStart.tsx`, `ProblemPanel.tsx`, `index.ts`, `problems.test.ts`, README.
- app: `workspace/store.ts` (problem actions), `workspace/problem-runs.ts` (new),
  `workspace/index.ts`, `workspace/problems.test.ts` (new), `shell/ProblemColumn.tsx` (new),
  `shell/ReferenceCompare.tsx` (new), `shell/AppShell.tsx` (right column inside the
  model/links providers; problem column vs inspector; start dialog), `shell/Palette.tsx` (LLD
  items open), `shell/Problem.test.tsx` (new), `testing/lld.ts` (new test kit),
  `problems.runner.test.ts` (new), README.
- docs: DATA-MODEL.md (ProblemProgress, schema v3, LLD fields), LLD-WORKFLOW.md
  ("Implementation (J15)"), MODES-RULES.md (calibration note), rules/README.md.

Public APIs added/changed:

- problems: `changedFiles`, `touchedCount`, `overlayFiles`, `referenceStages`, `sameCode`,
  `testClassOf`; `testGroups`, `problemTestRequest(problem, progress, files, javaVersion, skip?)`,
  `groupResults`, `allPass`, `groupOfFile`, `uncompiledFollowUps`, `notCompiledResults`;
  `newProgress`, `problemBoardFiles`, `isStarterCode`, `changedAnswers`, `nextFollowUp`,
  `followUpWindow`; `checkStep`, `checkSteps`, `scoreRubric`, `followUpStatus`, `runGroups`,
  `runIsStale` over `ProblemInputs`; `extractNouns`, `highlightNouns`, `singular`; components
  `ProblemStart`, `Requirements`, `ProblemPanel`, `ListEditor`, `NounHelper`, `Rubric`.
- core: `ProblemProgressSchema`/`ProblemProgress`, `CodeBoard.problem?`, `Snapshot`,
  `ClarifyingQuestionSchema`, `FollowUpSchema`, `ReferenceSolutionSchema` (+ types),
  `CURRENT_SCHEMA_VERSION` = 3.
- registry: `javaFilesUnder(modules, under)`.
- app/workspace: store `startProblem(problem, answers, confirmed)`, `updateProblem(boardId, fn)`,
  `confirmAnswers(boardId, problem, answers)`, `startFollowUp(boardId, followUp)`;
  `runProblemTests(ctx, boardId, problem)`, `problemOf(board)`.
- app/shell: `Palette` prop `onOpenProblem`.

Registry entries added: `lld.parking-lot` completed (9 steps, 6 rubric items, 3 follow-ups,
2 reference solutions).
Tests: +30 javalab (problems 15, store/runs 10, shell 2, real-runner 3 skipped without
`JAVALAB_RUNNER_URL`). javalab 401 + 4 skipped without a runner, 405 with one; sysdraw 1380,
platform 18, host 2. lint, typecheck, prettier, builds green. **But** the existing
`model.test.ts` "parses 2,000 lines in under 300 ms" failed in this session's (cloud) machine at
313–399 ms — also on an untouched copy of HEAD, so it's the machine, not this change (the model
module is unchanged). Re-run it on the Mac.
Done-when:

- J-F11: "Design a parking lot" from blank to all hidden tests: `app/problems.runner.test.ts`
  on a real runner (JDK 21) starts a problem board from the start screen's defaults, types each
  reference solution in, runs the problem tests, then starts each follow-up and types the
  reference's changes: 0 failures at every stage (21 → 25 → 29 → 33 tests), every step done,
  rubric 85 → 100 → 100 → 100 for both references. The starter compiles and fails all 16 hidden
  tests (score 20 = answers + no error findings). An unsynchronised version fails the
  concurrency test every run (checked 3×). Same play-through with a fake runner in
  `workspace/problems.test.ts`; the UI flow (palette → answers → actors → noun helper → run →
  follow-up → compare → reload) in `shell/Problem.test.tsx`. Seen in headless Chrome on the
  built host app (start screen, guide, noun helper, comparison diagrams).

Known gaps / follow-ups:

- **Answers don't select tests yet.** The spec says answers set which hidden tests apply; here
  the tests always check the defaults and a changed answer is recorded and flagged as such. Real
  answer-dependent tests need per-answer test sets (a later problem session can add
  `appliesWhen` to tests).
- Noun helper: click a noun to create the class (in the starter's package); drag-and-drop onto
  the diagram is not done. Extraction is a stop-word heuristic tuned on the parking-lot text.
- Interview mode (timer, timed follow-ups) and the Guided/Interview mode switch are J20; the board
  is simply in `guided-lld`. Hidden tests can't be traced (on purpose); visible and follow-up
  tests trace from the Tests tab as before.
- Follow-up tests are copied onto the board (so Test and Trace work on them); scoring always uses
  the registry copies. Deleting a follow-up's test file from the board doesn't un-start it.
- The rubric's "files changed" counts code files changed or deleted after the follow-up's
  snapshot; whitespace-only edits don't count. Undo across a follow-up start isn't possible
  (the start isn't undoable, by design).
- After the monthly-pass/EV follow-ups both references get a `god-class` _warning_ on ParkingLot
  (≥ 8 collaborators). Left as is and mentioned in the reference notes as the next refactor.
- J14 rule calibration done here (see MODES-RULES.md): god-class ignores enums/records/exceptions
  as dependencies; `accessorOf` knows record-style accessors.
- The concurrency test runs 40 rounds × 2 tests with 8 threads; on a slow machine the 30 s run
  limit is plenty (whole run ~2 s here), but it is a probabilistic test by nature.
- Next suggested session: J16

## J16 — Lessons, Core track — 2026-11-06

Status: partial (Core track done; OOP track moved to J16b as the task allows)
Changed:

- registry/lessons/core (new folders, each `entry.ts` + `files/<pkg>/*.java` + recorded
  `trace.json`): `primitives-vs-references`, `stack-vs-heap`, `string-pool`,
  `equals-vs-identity`, `integer-cache`, `static-vs-instance`, `final-keyword`,
  `initialization-order`, `exceptions-finally`, `checked-vs-unchecked`.
  `pass-by-value/trace.json` re-recorded (byte-identical).
- registry/lessons/README.md (track table, authoring steps, conventions).
- views/lessons.test.tsx (new).
- app/record/cli.test.ts: the `--all` tests derive the expected items from the registry instead
  of assuming exactly two traces (they broke as soon as content was added).
- docs: CURRICULUM.md (status line), PROGRESS.md.

Public APIs added/changed: none.
Registry entries added: `lesson.core.{primitives-vs-references, stack-vs-heap, string-pool,
equals-vs-identity, integer-cache, static-vs-instance, final-keyword, initialization-order,
exceptions-finally, checked-vs-unchecked}`, each with `quiz.<slug>-01` (predict-output) and
`quiz.<slug>-02` (mcq; `checked-vs-unchecked-02` is spot-the-bug with its own non-compiling
`Main.java`). Core track: 11/11 lessons.
Tests: +34 (`views/lessons.test.tsx`): every lesson replays all steps with forward and
from-scratch rebuilds giving the same memory model, memory and console views render at every
narrated step; predict-output answers equal the recorded stdout; quiz ids unique; per-lesson
narration claims asserted at their step (shared/unshared refs, collectable draft Order, pooled vs
new String, Integer cache, static counter, finally-before-return, balance unchanged after
exceptions, field defaults before constructors). javalab 435 + 4 skipped (+ the perf test below), sysdraw, platform, host
green; lint, typecheck, prettier, builds green. Same as J15: `model.test.ts` "2,000 lines in under
300 ms" fails on this (cloud) machine at ~340 ms, also on untouched HEAD; re-run on the Mac.
Traces were recorded with the runner jar from `runner/target` on JDK 21.0.12 (Maven Central was not
reachable to rebuild it).
Done-when: "lessons play in Learn mode": Learn mode itself is J20 (the palette does not open
lessons yet and lesson narration is not shown anywhere; PlayerBar shows only runner `note`s). What
J16 can prove is that every lesson plays in the trace player and views, which the new test does.

Known gaps / follow-ups:

- **J16b: OOP track** (classes and objects, encapsulation, inheritance and constructor chaining,
  polymorphism, abstraction, composition over inheritance, equals/hashCode/compareTo, immutability,
  nested classes, SOLID ×5 with before/after). Use the same format and test pattern.
- The Lesson schema has no `related` field, so lessons don't link to related lessons/patterns yet
  (the "Add a lesson" template asks for it). Add it in a schema session with a registry check.
- `pnpm javalab:record` can't record a brand-new item: the registry rejects an entry whose
  trace.json is missing, so a `{}` placeholder is needed first (documented in the lessons README).
  The recorder could tolerate missing traces for the folders it is asked to record.
- Predict-output answers contain `\n` for multi-line output; J20's Predict/Learn UI should render
  options with `white-space: pre`.
- `static-vs-instance` will raise the `mutable-static-state` finding on its board, which is on
  purpose (interview Q 2 discusses it); J20 may want lessons to show findings as teaching notes.
- Next suggested session: J16b

## J17a — Lessons, Collections track — 2026-11-06

Status: partial (J17 split as the task allows: Collections done here; Concurrency is J17b, JVM +
Modern Java is J17c)
Changed:

- registry/lessons/collections (new folders, each `entry.ts` + `files/<pkg>/*.java` + recorded
  `trace.json`): `arraylist-vs-linkedlist`, `hashmap-internals`, `hashset`, `linkedhashmap-lru`,
  `treemap`, `priorityqueue`, `arraydeque`, `fail-fast-iterators`, `comparable-vs-comparator`,
  `generics-type-erasure`, `wildcards-pecs`.
- registry/lessons/README.md (status, Collections table, notes).
- views/lessons.test.tsx: collections lessons also render the Collections view at every narrated
  step; new "Collections narration matches the trace" block (renderer models, linked order,
  modCount, shared refs).
- rules/rules.test.ts: "every seeded program without rule errors" now takes a per-item list of
  intentional error findings (`lesson.collections.hashset` → `rule.equals-without-hashcode`) and
  asserts they fire.
- docs: CURRICULUM.md (status line), PROGRESS.md.

Public APIs added/changed: none.
Registry entries added: `lesson.collections.{arraylist-vs-linkedlist, hashmap-internals, hashset,
linkedhashmap-lru, treemap, priorityqueue, arraydeque, fail-fast-iterators,
comparable-vs-comparator, generics-type-erasure, wildcards-pecs}`, each with `quiz.<slug>-01`
(predict-output) and `quiz.<slug>-02` (mcq; `comparable-vs-comparator-02` is spot-the-bug).
Collections track: 11/11 lessons.
Tests: +33 (`views/lessons.test.tsx`: 11 replay, 11 content, 11 narration checks), all passing.
javalab 472 passing with a runner (`JAVALAB_RUNNER_URL`), sysdraw 1380, platform 18, host 2;
lint, typecheck, prettier, builds green. Same as J15/J16: `model.test.ts` "2,000 lines in under
300 ms" fails on this (cloud) machine; the model module is untouched. Re-run on the Mac.
Traces recorded with `runner/target/javalab-runner.jar` on JDK 21.0.12 (this Mac's sandbox VM has
JDK 11, so recording ran in the cloud workspace).
Done-when: as in J16, Learn mode is J20; every lesson replays through the player, memory, console
and collections views, and the narrated claims are asserted at their steps.

Known gaps / follow-ups:

- **J17b: Concurrency track** (14 lessons). The threads view and lock events exist (J13); use the
  same format and test pattern. Multi-thread traces are scheduling-dependent: assert on states
  and outcomes, not exact step numbers, or force the interleaving (latches) before recording.
- **J17c: JVM + Modern Java.** JVM topics that can't be traced (memory areas, class loading
  internals, GC generations, JIT) need authored step animations labelled "illustration": there is
  no schema for that yet (Lesson requires a recorded `trace`). J17c should add an optional
  `illustration` (steps of captioned frames) to the Lesson schema, or a `kind: 'illustration'`
  trace source, plus a renderer for it.
- J16b (OOP track) is still open.
- A user class that extends a JDK collection (e.g. `class LruCache extends LinkedHashMap`) is
  drawn as a plain object with only its own fields: the runner takes the user-object path before
  checking render hints. `linkedhashmap-lru` uses composition to sidestep it. A runner session
  could send internals for user subclasses of hinted classes.
- The memory view shows a just-constructed object as collectable for one step before it is
  assigned to a local (e.g. `linkedhashmap-lru` step 7). Narration avoids that step.
- `generics-type-erasure` uses a raw type on purpose (`@SuppressWarnings`); no rule fires on it.
- Next suggested session: J16b or J17b

## J18a — Design patterns, creational + structural — 2026-11-07

Status: partial (J18 split as the task asks: creational + structural done here; behavioral is
J18b, principles + microservice-java is J18c)
Changed:

- core/schemas/registry.ts: `RefactorExerciseSchema` and an optional `Pattern.refactor`.
- registry/patterns (new folders, each `entry.ts`, `files/{structure,example,variants/<name>,
refactor/{starter,keep-green,goal,solution}}/<pkg>/*.java`, recorded `trace.json`):
  `singleton`, `factory-method`, `abstract-factory`, `builder`, `prototype`, `adapter`, `bridge`,
  `composite`, `decorator`, `facade`, `flyweight`, `proxy`.
- registry/patterns/strategy: Refactor exercise (switch on plan name → FeeStrategy) in
  `entry.ts` + `files/refactor/`. Its trace is unchanged.
- app/patterns.catalog.test.ts (new): the registry completeness test (catalog per category;
  roles, when/when-not, interview Qs, related, variants; structure draws a diagram; realistic
  example with a trace that ends ok and draws a sequence diagram; J14 detector finds the pattern
  in its own example; refactor checks hold on the solution and not all on the starter).
- app/patterns.runner.test.ts (new, needs `JAVALAB_RUNNER_URL`): structure, example and variants
  compile; refactor starter keeps green with a goal test failing; solution passes all.
- docs: DATA-MODEL.md (RefactorExercise), CURRICULUM.md (status), registry/README.md (layout),
  registry/patterns/README.md (status, folder layout, completeness tests), PROGRESS.md.

Public APIs added/changed: `RefactorExerciseSchema`, `type RefactorExercise` (from `@/core`);
`Pattern.refactor?: RefactorExercise`.
Registry entries added: `pattern.{singleton, factory-method, abstract-factory, builder,
prototype, adapter, bridge, composite, decorator, facade, flyweight, proxy}`.
Tests: +106 (catalog 13 × 6 + 2, runner 13 × 2), all passing with a runner. javalab 578 passing +
the known `model.test.ts` "2,000 lines in under 300 ms" failure on this (cloud) machine (model
untouched; re-run on the Mac), sysdraw 1380, platform 18, host 2; lint, typecheck, prettier,
builds green. Traces recorded with `runner/target/javalab-runner.jar` on JDK 21.0.12 in the cloud
workspace (the Mac's sandbox VM has JDK 11).
Done-when: "every pattern passes the registry completeness test": true for all 13 patterns in
the registry. The completeness test did not exist before; it is the J18a catalog test.

Known gaps / follow-ups:

- **J18b: behavioral** (Chain of Responsibility, Command, Iterator, Mediator, Memento, Observer,
  State, Template Method, Visitor, Interpreter; Strategy exists). Add `behavioral` to `CATALOG`
  in patterns.catalog.test.ts. Observer and State have J14 detectors: the catalog test will
  require high confidence on their examples.
- **J18c: principles + microservice-java.** Some principles (SOLID, DRY/KISS/YAGNI) are not one
  structure; their `structure` can be a before/after pair, but the "≥2 types and a relation" and
  refactor checks still apply. Spring / Resilience4j mappings go in `javaVariants` notes.
- Refactor mode itself is J20: the exercises are data only. Suggested flow: board starts from
  `starter`, tests = keep-green (visible) + goal (hidden or a second group), success = all pass
  and every `checks` entry holds (the catalog test's `checkFails` is the reference logic).
- Patterns without a J14 detector (abstract factory, prototype, adapter, bridge, composite,
  facade, flyweight, proxy) get no pattern overlay yet; the "Add a design pattern" template asks
  for one "if feasible". Proxy examples are detected as Decorator (same structure).
- No narration on patterns (the Pattern schema has none); the pattern page/player UI is not
  built yet, so patterns are visible only in the palette. A pattern view is a J20 or later task.
- The singleton example's `MetricsRegistry` and the flyweight starter's static counter raise
  only warn/info findings (none at error level).
- Next suggested session: J18b

## J19a — LLD problem library: vending machine, logger, LRU cache, library — 2026-11-07

Status: partial (J19 is "3–4 per session": these 4 done; the rest of CURRICULUM.md's list is
J19b–d)
Changed:

- registry/lld (new folders, each `entry.ts` + `files/{starter,visible,hidden,concurrency,
followups/<id>,reference/<name>/{base,followups/<id>}}/<pkg>/*.java`, same layout as
  parking-lot): `vending-machine` (pkg `vending`), `logger` (`logging`), `lru-cache` (`cache`),
  `library` (`library`); `lld/README.md`.
- app/lld.catalog.test.ts (new): completeness of every LLD problem without a runner (see
  lld/README.md); includes the parking lot.
- app/problems.runner.test.ts: a J19 block over every other problem (starter compiles and fails
  every hidden test; each reference passes every test at every stage and ends at 100/100).
- docs: CURRICULUM.md (status), LLD-WORKFLOW.md (optional concurrency, manual steps, rule
  checks, "concurrency tests must fail an unsynchronised version"), PROGRESS.md.

Public APIs added/changed: none (content + tests only; no schema change).
Registry entries added: `lld.vending-machine` (8 steps, no concurrency; follow-ups maintenance,
card-payment; 2 refs), `lld.logger` (9 steps; key-value, async-sink; 1 ref), `lld.lru-cache`
(9 steps, 3 manual; ttl, eviction-listener; 2 refs), `lld.library` (9 steps; premium, renewal;
1 ref).
Tests: +32 (catalog 22, runner 10). javalab 611 passing with a runner (570 + 40 skipped without
one, plus the known `model.test.ts` "2,000 lines in under 300 ms" failure on this cloud machine
in the run without a runner; it passed in the runner run; model untouched), sysdraw 1380,
platform 18, host 2; lint, typecheck, builds green; prettier green except PROGRESS.md, which
was already unformatted before this session (formatted now). The real-runner suite ran 3× with
0 failures. Runner: `runner/target/javalab-runner.jar` on JDK 21.0.12 in the cloud workspace
(the Mac's sandbox VM has JDK 11).
Done-when: "reference solutions score 100% in the rubric": all 6 references end at 100/100 after
their last follow-up on a real runner, every test passing at every stage (base scores 80–85
because the follow-up rubric items are still pending). Each starter compiles and fails every
hidden test. Each concurrency test was checked against the reference with its locks stripped
(synchronized, Lock, ConcurrentHashMap → HashMap): it fails 3 runs out of 3.

Known gaps / follow-ups:

- **J19b:** tic-tac-toe / snake and ladder, ATM, elevator, rate limiter (class level). Then
  J19c Splitwise, BookMyShow, hotel booking; J19d chess, food delivery. Copy one of the J19a
  folders; `lld.catalog.test.ts` and the runner test pick new problems up automatically.
- **Rule calibration (J14 rules, warnings only, scores unaffected):** `fat-interface` counts a
  method that returns a constant as "empty" (StandardMembership.maxLoans(), the vending states'
  allowsAdmin()), and throwing defaults/overrides on state interfaces (refusing an action is
  the State pattern's point). `public-mutable-field` flags a getter returning a field that was
  built with `List.copyOf` (CannotMakeChangeException.refund()). A rules session could fix
  both.
- Vending reference 1 gets a `god-class` warning after the card-payment follow-up (methods in
  unrelated groups); mentioned in its notes as the cost of keeping sale data in the context.
- Pattern detection has no Chain of Responsibility, Facade or Repository detector, so the logger
  scores Strategy (its formatter) and the library scores "no god class" instead. LRU has no
  pattern item; its entity/relationship/pattern steps are manual.
- Answers still don't select tests (J15 gap): hidden tests check the defaults.
- `pattern.state` (the vending step check) has a J14 detector but no registry entry yet (J18b);
  the check works on the detector id.
- Next suggested session: J19b (or J18b)

## J20 — Modes and progress — 2026-11-07

Status: done
Changed:

- platform: `modes/types.ts` (`SUBJECT_KINDS`, `SubjectKind`; `ModeSubject.kind` widened to
  problem/lesson/pattern/quiz/debug), `progress/index.ts` (Attempt `subjectKind` uses it; old
  files still parse, no migration), `kits.test.ts`, README.
- core: `schemas/board.ts` (`PracticeSchema`, `PracticeRunSchema`, `InterviewSchema`,
  `CodeBoard.practice`, `ProblemProgress.interview`), `schemas/registry.ts` (`DebugItemSchema`,
  `BUG_KINDS`, `TOPIC_IDS`/`TopicIdSchema`, `DebugItemIdSchema`; `RegistryIdSchema` accepts
  `debug.*`), `migrations.ts` (v3→v4), `schemas.test.ts`.
- registry: new kind `debugItem` (`kit.ts` `defineDebugItem`, `build.ts` `debugItems()`,
  `registry.ts`, `index.ts`), `debug/` (10 items + README), README.
- modes (new code): `types.ts`, `registry.ts`, `host.ts`, `practice.ts`, `interview.ts`,
  `topics.ts`, `catalog.ts`, `controller-kit.ts`, `controllers/{learn,sandbox,guided-lld,
interview,debug,predict,refactor}.ts`, `ui/{common,LearnPanel,PredictPanel,DebugPanel,
RefactorPanel,InterviewBar,ModeSwitcher,ModePicker,ProgressPage}.tsx`, `modes.test.ts`,
  `index.ts`, README.
- problems: `ProblemPanel.tsx` (`guided` prop: Interview hides hints, the reference comparison
  and manual follow-up starts).
- app: `workspace/store.ts` (`setMode`, `startPractice`, `loadPractice`, `updatePractice`,
  `startProblem(…, mode)`; interview boards are named "Interview: …"), `workspace/practice-runs.ts`,
  `workspace/mode-services.ts`, `workspace/ModeHostRunner.tsx`, `workspace/index.ts`,
  `shell/AppShell.tsx` (mode switcher + Progress button in the header, mode picker and Progress
  dialogs, mode host, practice column), `shell/PracticeColumn.tsx`, `shell/mode-actions.ts`,
  `shell/ProblemColumn.tsx` (interview bar, start dialog mode), `shell/Palette.tsx` (lessons and
  patterns open in Learn), `mount.tsx` (`modes` option), tests `debug.catalog.test.ts`,
  `debug.runner.test.ts`, `shell/Modes.test.tsx`, `workspace/store.test.ts`.
- docs: MODES-RULES.md (J20 notes), DATA-MODEL.md (practice, interview, debug items, v4),
  PROGRESS.md.

Public APIs added/changed:

- platform: `SUBJECT_KINDS`, `type SubjectKind`.
- core: `PracticeSchema`/`Practice`, `PracticeRunSchema`/`PracticeRun`,
  `InterviewSchema`/`Interview`, `DebugItemSchema`/`DebugItem`, `DebugItemIdSchema`, `BUG_KINDS`,
  `TOPIC_IDS`, `TopicIdSchema`/`TopicId`; `CURRENT_SCHEMA_VERSION` = 4.
- registry: `defineDebugItem`, `registry.debugItems()`.
- modes: `modeRegistry`; `createModeHost({ modes, store, progress, perform, recordEveryMs? })`
  → `{ sync(ctx, why?), tick(ctx), act(action, ctx), key() }`, `sessionKey`, `attemptIdOf`;
  `ModeContext`, `ModeEffect`, `ModeStateBase`, `JavaLabModeController`,
  `PRACTICE_KIND_OF_MODE`; practice: `applySolution`, `predictItems`, `findPredictItem`,
  `nextPredictItem`, `predictStreak`, `practiceTarget`, `boardTarget`, `targetTitle`,
  `practiceBoardFiles`, `newPractice`, `practiceTests`, `practiceTestRequest`, `runStatus`,
  `practiceRunIsStale`, `designChecks`, `hintedScore`; interview: `INTERVIEW_MS`,
  `FIRST_FOLLOW_UP_MS`, `FOLLOW_UP_EVERY_MS`, `interviewSchedule`, `interviewClock`,
  `formatClock`; topics: `TOPIC_LABELS`, `topicOf`, `topicItems`, `topicStrengths`,
  `firstSteps`, `WEAK_BELOW`; `modeItems`; state types per controller; components
  `LearnPanel`, `PredictPanel`, `DebugPanel`, `RefactorPanel`, `InterviewBar`, `ModeSwitcher`,
  `ModePicker`, `ProgressPage`.
- app/workspace: store actions above; `runPracticeTests(ctx, boardId, registry?)`;
  `createModeServices({ progress?, otherApps?, registry?, now? })`, `ModeServicesContext`,
  `useModeServices`, `useModeSession`, `useModeAct`, `useAttempts`, `ModeDriver`,
  `ModeHostRunner`, `PROGRESS_KEY` ('javalab.progress'), `SYSDRAW_PROGRESS_KEY`.
- problems: `ProblemPanelProps.guided?`.

Registry entries added: `debug.{parking-npe, price-lookup, session-cleanup, bank-deadlock,
session-leak, discount-singleton, overbooked-seats, admin-check, stock-tie, cart-mutable-key}`
(one per bug kind).
Tests: +56 javalab (modes 16, shell modes 6, debug catalog 21, debug runner 10, store 1,
schemas 2), +1 platform. javalab 667 passing with a runner (617 + 50 skipped without one),
sysdraw 1380, platform 19, host 2; lint, typecheck, prettier, builds green. The `model.test.ts`
"2,000 lines in under 300 ms" check failed once in the no-runner run on this (cloud) machine
(316 ms) and passed in the runner run; the model is untouched. The debug runner suite ran 3×
with 0 failures (JDK 21.0.12, `runner/target/javalab-runner.jar`, cloud workspace).
Done-when: "each mode works end to end on at least one item": `app/shell/Modes.test.tsx` through
the real shell — Learn (string-pool lesson from the palette: trace opens, predict point wrong then
right, timeline to the end, end quiz, "Lesson quiz passed · 50%", attempt recorded), Predict
(right answer → streak 1 + trace, Next question loads another quiz, wrong answer → streak 0, the
Progress page shows the streak, a weak topic and SysDraw), Debug (parking-npe: failing run, hint,
fix typed in the editor, passing run, explanation, score 80), Refactor (Strategy exercise: goal
tests sent hidden, new files and rewritten Checkout typed in, all design checks green, passing
run, score 100), Interview (start from the picker, 45:00, no hints/compare, the first follow-up
arrives at minute 20, finish → score kept, compare opens), Guided → Interview in place, Sandbox
back to the inspector. Guided LLD end to end stays `shell/Problem.test.tsx` (J15). Also seen in
headless Chrome on the built host (Learn, Debug, Interview clock ticking, Predict, Progress).

Known gaps / follow-ups:

- **Progress is per browser** (localStorage), like SysDraw's; the "shared progress store" is the
  same platform store/format with a JavaLab key, and the Progress page reads SysDraw's key
  read-only. SysDraw's own Progress page does not show JavaLab yet (a SysDraw session could read
  `javalab.progress` the same way).
- Learn does not lock the player at predict points: the predict-output quiz is shown first with
  a "before you play" prompt, but stepping is allowed. Lessons have no narration-step predict
  points in the schema (quizzes have no step); a schema session could add `Quiz.atStep`.
- Interview: answers still don't select tests (J15 gap); there is no pause; restarting an
  interview means starting a new interview board from the picker.
- Predict items are the lesson quizzes (44 today); the stand-alone `quizzes/` folder is still
  empty (J21 adds the 150-item bank — Predict picks them up when they have files and options).
- Mode sessions are judged on the active board only; attempts on other boards keep their last
  recorded state until reopened.
- Weak-topic suggestions skip LLD problems in Interview mode (Guided first) and patterns in Learn
  (Refactor first).
- Next suggested session: J21 (or the open content sessions J16b, J17b/c, J18b/c, J19b–d)

## J21 — Question bank + polish — 2026-11-07

Status: done (the onboarding tour from the spec's J21 was left out of this session's task)
Changed:

- core: `schemas/registry.ts` (`Quiz.lesson`, `Quiz.topic`), `schemas/board.ts`
  (`PracticeSetSchema`, `Practice.set`).
- registry: `quizzes/` (150 folders + README), README.
- modes: `practice-set.ts` (new), `practice.ts` (`predictItems` includes bank quizzes, also
  code-less ones via their lesson; `predictTopic`), `topics.ts`, `types.ts` (effects
  `start-set`, `open-lesson`), `controllers/predict.ts` (sets, missed lessons),
  `ui/PredictPanel.tsx`, `ui/PracticeSetPicker.tsx` (new), `ui/common.tsx` (numbered options),
  `ui/ModePicker.tsx` (no-match state), `index.ts`.
- app: `shell/shortcuts.ts`, `shell/ShortcutsUi.tsx`, `shell/GlobalShortcuts.tsx` (new),
  `shell/AppShell.tsx` (shortcuts provider, help dialog + header button, practice set picker),
  `shell/PracticeColumn.tsx` (Predict keys), `shell/mode-actions.ts` (`startPracticeSet`),
  `workspace/mode-services.ts` (`openLesson`, set effects, `random`), `workspace/store.ts`
  (`startPractice`/`loadPractice` take a set), `testing/perf-fixtures.ts` (new).
- perf: `views/threads/ThreadsView.tsx` + `model.ts` (memoised lanes, `thinRuns`,
  `thinMarkers`), `views/sequence/SequenceView.tsx` (window moves in blocks of 50, memoised
  rows), `model/cst.ts` (per-node descendant index for `findAll`).
- errors / a11y: `model/client.ts` (worker failure → in-thread parsing), `model/java-lang.ts`
  (more java.lang types), `editor/CodeEditor.tsx` (× outside the tablist, Delete closes a tab),
  `editor/FileTree.tsx`, `editor/monaco/MonacoView.tsx`, `diagram/UmlNode.tsx`,
  `shell/BoardTabs.tsx`, `shell/BottomDrawer.tsx`, `shell/RunBar.tsx`, `text-slate-400` →
  `text-slate-500 dark:text-slate-400` in 48 places (contrast).
- tests: `app/quizzes.catalog.test.ts`, `app/quizzes.runner.test.ts`, `app/perf.test.tsx`,
  `app/shell/shortcuts.test.ts`, `app/shell/Shortcuts.test.tsx`, `modes/practice-set.test.ts`,
  `modes/ui/empty-states.test.tsx` (new); `app/shell/Modes.test.tsx` (practice set),
  `modes/modes.test.ts`, `app/record/cli.test.ts` (bank traces), `model/model.test.ts` (worker
  fallback; its perf test moved to `app/perf.test.tsx`).
- docs: DATA-MODEL.md, MODES-RULES.md, CURRICULUM.md, PROGRESS.md.

Public APIs added/changed:

- core: `QuizSchema` fields `lesson?`, `topic?`; `PracticeSetSchema`/`PracticeSet`,
  `Practice.set?` (no schema-version bump: optional).
- modes: `predictTopic`, `SET_SIZES`, `DEFAULT_SET_SIZE`, `setTopics`, `setTopicLabel`,
  `itemsOfTopic`, `drawPracticeSet(items, topic, size, random?)`, `recordSetAnswer`,
  `nextInSet`, `setProgress`, `SetProgress`, `SetTopic`, `PracticeSetPicker`; `PredictState.set`,
  `.missed`; actions `new-set`, `open-lesson`; `ModeEffect` `start-set`, `open-lesson`.
- app: `createModeServices({ random })`, `openLesson(ws, registry, lessonId)`,
  `startPracticeSet(store, registry, topic, size, random)`; store `startPractice({…, set})`,
  `loadPractice(id, {…, set})`; shortcuts `SHORTCUTS`, `createShortcutRegistry`, `useShortcut`,
  `useShortcuts`, `parseKeys`, `matchesCombo`, `formatKeys`, `ShortcutsProvider`, `ShortcutsHelp`.
- views: `thinRuns`, `thinMarkers`, `SEQUENCE_WINDOW_STEP`.

Registry entries added: 150 `quiz.*` (106 predict-output, 14 spot-the-bug, 30 mcq; core 54,
collections 45 linked to all 22 lessons; oop 18, concurrency 12, modern 14, jvm 7 by topic).
148 have recorded traces (4.9 MB, lazy-loaded chunks).
Tests: +~330 (mostly per-quiz cases). javalab 1379 passing with a runner (1093 + 286 skipped
without one), sysdraw 1380, platform 19, host 2; lint, typecheck, prettier, builds green.
Every predict-output answer was checked three ways: by a plain `java` run while writing, against
its recorded trace's stdout (offline test), and by a fresh JUnit run on the runner.
Done-when:

- **Lighthouse accessibility ≥ 90:** `/javalab` on the built host scores 100 (mobile and
  desktop presets; it was 89 before the fixes). A Lighthouse user flow over 11 states scores
  93–100: start 100, shortcuts dialog 100, trace Memory/Sequence/Threads/Collections/Console 97,
  Predict picker 97, Predict question/answered 93, Progress 94. Left: tree items whose name
  (from the package label) doesn't include nested file names (`label-content-name-mismatch`),
  and UML member rows under 24 px (`target-size`; the canvas zooms).
- **Perf fixtures pass** (`app/perf.test.tsx`, this machine, jsdom): 2,080-line project cold
  parse 132 ms (< 300), re-parse after typing in one file 28 ms (was ~200 ms on the 3,200-line
  probe before the CST index), review 2 ms, elk layout 37 ms; 50,000-step trace validates in
  685 ms, prepare + 500 seeks 53 ms, opens in the shell in 175 ms; per step: Memory 19 ms,
  Sequence 17 ms (was ~28–48), Collections 5, Threads 8 ms (was ~400 ms: every lane redrawn
  every step), Console 3 ms.

Known gaps / follow-ups:

- OOP / concurrency / modern / JVM bank quizzes have `topic` but no `lesson` yet: when J16b /
  J17b/c write those lessons, add `lesson:` to the matching quizzes (catalog test then requires
  each new lesson to have a linked quiz).
- Validating a 50,000-step trace (Zod) takes ~0.7–1.3 s on the main thread when it arrives from
  the runner; moving runner calls into a worker would remove the pause.
- No onboarding tour (not in this session's task).
- Shortcuts are not configurable; Alt+digit on some keyboard layouts may type characters
  (matched by physical key, so it still works).
- Next suggested session: J16b (OOP lessons, then link the OOP bank quizzes) or J19b.

## J22 — Adjustable workspace layout and layout shortcuts — 2026-11-07

Status: partial (implemented and type-checked; the Vitest suite and ESLint could not be run in the
authoring sandbox, whose `node_modules` has macOS-only binaries — run `pnpm -r test` and
`pnpm -r build` on the Mac before relying on it)
Changed:

- core: `schemas/board.ts` (`DRAWER_TABS`, `DrawerTabSchema`, `SPLIT_MIN/MAX`, `DEFAULT_SPLIT`,
  `ShellLayoutSchema`, optional `CodeBoard.shell`; lenient per field, no schema-version bump).
- app: `prefs.ts` (`DrawerTab`/`DRAWER_TABS` now re-exported from core), `workspace/store.ts`
  (`setShellLayout`, `ShellLayoutPatch`), `shell/layout.ts` (new), `shell/Dock.tsx` (new),
  `shell/SplitPane.tsx` (new), `shell/AppShell.tsx` (docks, split, per-board drawer tab/order),
  `shell/BottomDrawer.tsx` (`order`/`onReorder`, `useTabDrag`), `shell/GlobalShortcuts.tsx`
  (`layout` prop, 8 handlers), `shell/shortcuts.ts` (8 definitions, arrow key labels),
  `shell/ShortcutsUi.tsx` (footer wording).
- tests: `shell/layout.test.ts`, `shell/Layout.test.tsx` (new); `shell/shortcuts.test.ts` (key
  regex, J22 case).
- docs: VIEWS.md ("Workspace layout controls"), MODES-RULES.md (shortcuts), `src/app/README.md`,
  PROGRESS.md.

Public APIs added/changed:

- core: `ShellLayoutSchema`/`ShellLayout`, `DrawerTabSchema`, `DRAWER_TABS`, `DrawerTab`,
  `SPLIT_MIN`, `SPLIT_MAX`, `DEFAULT_SPLIT`; `CodeBoard.shell?`.
- app: store `setShellLayout(boardId, patch)` (`undefined` resets a field); `useShellLayout()`,
  `resolveLayout`, `normalizeOrder`, `moveTab`, `clampSplit`, `roundSplit`, `MIN_PANE_PX`,
  `SPLIT_STEP`; `Dock`, `SplitPane`; `BottomDrawer` props `order`, `onReorder`;
  `GlobalShortcuts` prop `layout`.
- shortcuts: `layout.docks` Mod+\, `layout.dock.left/right` Mod+Alt+←/→,
  `layout.split.coding/workflow` Mod+Alt+↑/↓ (±5%), `layout.split.reset` Mod+Alt+0,
  `layout.tab.earlier/later` Mod+Shift+←/→ (all `whileTyping: false`).

Registry entries added: none.
Tests: +~20 cases in 3 files (written, not yet run). Typecheck (`tsc -b`) and Prettier clean.
Known gaps / follow-ups:

- Not run: Vitest, ESLint, `pnpm -r build` (see Status). Pointer-drag tests use mocked geometry.
- Dock open/closed state and the split/order are per board; "width" is the dock's fixed width
  (docks are not resizable in this session).
- The drawer tab shown is per board (fallback: device pref); drawer open/closed stays per device.
- Alt+1…7 select tabs by name, so after a reorder the digit no longer matches the tab position.
- Browsers reserve some of these combos (Chrome on macOS uses ⌘+⌥+←/→ to switch browser tabs,
  Windows/Linux window managers may take Ctrl+Alt+arrows); they may never reach the page there.
- Ctrl/⌘+Alt+↑/↓: ↑ gives Coding more room, ↓ gives Workflow more.
- Touch/mobile layout and layout presets are out of scope.
Next suggested session: J16b (OOP lessons) or J19b.

## DOC — User guide — 2026-11-07

Status: done
Changed: `apps/javalab/docs/USER-GUIDE.md` (new), `apps/javalab/docs/PROGRESS.md` (this note).
Public APIs added/changed: none.
Registry entries added: none.
Tests: none (docs only).
Known gaps / follow-ups:

- Written from the docs and source, not from a live walk-through in a browser; check button labels
  against the running app (player bar speed control, project rename, board delete).
- Content lists (lessons, patterns, LLD problems) reflect J16–J19a; update when J16b/J17b/J18b/J19b land.
Next suggested session: J16b (OOP lessons) or J19b.

## J22b — SysDraw-style collapsible docks and drawer icon — 2026-11-07

Status: partial (implemented, type-checked and Prettier-clean; Vitest could not run in the
authoring sandbox — its `node_modules` has macOS-only native binaries and no disk to reinstall.
Run `pnpm -r test` and `pnpm -r build` on the Mac.)
Changed:

- app: `shell/Dock.tsx` (rewritten: panel header with PanelLeftClose/PanelRightClose; collapsed
  40 px rail with PanelLeftOpen/PanelRightOpen, section icons, vertical title; focus hand-off),
  `shell/AppShell.tsx` (dock titles, `LEFT_SECTIONS` FolderTree/Shapes, `rightColumnTitle`,
  shortcut tooltips), `shell/BottomDrawer.tsx` (Hide/Show text → PanelBottomClose/PanelBottomOpen
  icon button, `aria-controls="drawer-body"`).
- tests: `shell/Layout.test.tsx` (labels now "Hide/Show left|right panel"; +2 cases: rail icons
  and vertical title, drawer icon toggle).
- docs: `docs/JAVALAB-SPEC.md` (J22 rewritten in Goal/Read/Build/Out of scope/Done when shape;
  J-F13 row), `apps/javalab/docs/VIEWS.md`, `src/app/README.md`, PROGRESS.md.

Public APIs added/changed:

- `Dock` props: `title: string`, `sections?: DockSection[]`, `shortcut?: string` (new);
  accessible names `Hide <label>` / `Show <label>` (were `Collapse` / `Open`). Test ids
  `dock-hide-<side>`, `dock-toggle-<side>` (rail show button), `dock-rail-<side>`.
- `BottomDrawer` toggle: test id `drawer-toggle`, names `Hide bottom drawer` / `Show bottom drawer`.

Registry entries added: none.
Tests: +2 cases (written, not yet run); `tsc -b` clean.
Known gaps / follow-ups:

- Left dock is still one unit (Projects + Palette collapse together); SysDraw collapses them
  separately. The rail's Projects/Palette icons both reopen the whole dock.
- Dock widths still fixed; drawer has no resize/maximise (SysDraw's metrics drawer has both).
Next suggested session: J16b (OOP lessons) or J19b.

## J22c — Resizable bottom drawer (drag the top edge, like SysDraw) — 2026-11-07

Status: partial (type-checked and Prettier-clean; Vitest not run here: macOS-only native binaries
in `node_modules`. Run `pnpm -r test` and `pnpm -r build` on the Mac.)
Changed:

- app: `shell/drawer-size.ts` (new: `DrawerSize`, clamp, `drawerBodyHeight`, `resizeByKey`; same
  rules as SysDraw's `metrics-ui/drawer-size.ts`, copied because apps never import each other),
  `shell/BottomDrawer.tsx` (separator handle on the top edge, `useDrawerResize`, Maximize2 /
  Minimize2 button, body height from `size`), `shell/AppShell.tsx` (passes prefs size),
  `prefs.ts` (`drawerHeightPx: number | null`, `drawerMaximized`).
- tests: `shell/drawer-size.test.ts` (new), `prefs.test.ts` (+1), `shell/Layout.test.tsx` (+1:
  drag, key, maximise, reload).
- docs: `docs/JAVALAB-SPEC.md` (J22 Build/Done when, J-F13), `apps/javalab/docs/VIEWS.md`.

Public APIs added/changed: `BottomDrawer` props `size?: DrawerSize`, `onSize?`; test ids
`drawer-resize` (separator "Resize bottom drawer"), `drawer-maximize`; `UiPrefs.drawerHeightPx`,
`UiPrefs.drawerMaximized`.
Registry entries added: none.
Tests: +3 files' cases (written, not yet run); `tsc -b` clean.
Known gaps / follow-ups:

- `drawer-size` is duplicated in both apps; a later platform session could move it to
  `packages/platform/ui` and have both apps import it.
- Drawer height is per device, not per board (matches SysDraw).
- Each pointer move saves prefs to localStorage (cheap, but could be debounced).
Next suggested session: J16b (OOP lessons) or J19b.

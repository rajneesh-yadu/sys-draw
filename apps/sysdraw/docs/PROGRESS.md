# SysDraw — Progress

Every session appends a handoff note below (template in ROADMAP.md → Templates). Newest last.
Read this file and ARCHITECTURE.md at the start of every session.

## Follow-ups

- Decide whether to keep `docs/SPEC.MD` (it still holds the session prompts, section 10) or delete it once all prompts have been run.
- Run `pnpm exec playwright install chromium` once per machine before `pnpm e2e`.

---

## S01 — Scaffold and docs — 2026-10-31

Status: done
Changed: repo root config (package.json, tsconfig*.json, vite.config.ts, eslint.config.js, playwright.config.ts, .prettierrc.json, .prettierignore, .gitignore, .editorconfig, index.html, README.md), src/\* (all 14 module folders with index.ts + README.md, registry/engine/core subfolders), src/app/{main.tsx,index.css,index.ts,layout/AppShell.tsx}, src/test/setup.ts, tests/boundaries.test.ts, e2e/shell.spec.ts, docs/\*.md
Public APIs added/changed: `app` → `AppShell()` (five-region layout). All other modules export nothing yet (`export {}`).
Registry entries added: none
Tests: 7 added (2 AppShell render tests, 5 boundary-lint tests), all passing; 1 Playwright smoke test (`pnpm e2e`)

Notes:

- Stack versions: React 19, Vite 8, TypeScript 6.0 (pinned `~6.0` — typescript-eslint does not support TS 7 yet), Tailwind 4 (via `@tailwindcss/vite`, no config file), ESLint 10 flat config, Vitest 5, Playwright 1.64, pnpm 9 (`packageManager` field).
- TS is strict plus `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `verbatimModuleSyntax`. Path alias `@/*` → `src/*` (tsconfig + Vite).
- Module boundaries: `MODULE_DEPENDENCIES` in `eslint.config.js` mirrors ARCHITECTURE.md. One `boundaries/dependencies` rule enforces both the table and "only through index.ts" (`fileInternalPath` selector; the separate `entry-point` rule is deprecated in plugin v7). `boundaries/no-unknown-files` means every file under `src/` must live in a module folder. `src/test/` is a `test-support` element for Vitest setup.
- The browser entry lives at `src/app/main.tsx` (part of the `app` composition root) rather than `src/main.tsx`, so every file under `src/` belongs to a module.
- Engine gets an extra `behaviors/` folder (the spec's component template refers to `src/engine/behaviors/`).
- The two embedded diagrams in the spec (architecture layers, roadmap) were not in the markdown; ARCHITECTURE.md has a text layer diagram and ROADMAP.md a phase table reconstructed from the session list.

Known gaps / follow-ups:

- No Radix, Zustand, React Flow, Zod, Dexie, Comlink yet — each owning session adds its own dependency.
- Dark mode follows the OS (`prefers-color-scheme`); a theme toggle is S21.

Next suggested session: S02 — Core schemas and migrations

---

## S02 — Core schemas and migrations — 2026-10-31

Status: done
Changed: src/core/{index.ts, README.md, ids.ts, units.ts, validation.ts, load.ts}, src/core/schemas/{common,graph,scenario,result,registry,workspace,index}.ts, src/core/migrations/{index,types,v0-to-v1}.ts, src/core/fixtures/sample-workspace.ts, tests (`ids.test.ts`, `units.test.ts`, `schemas/schemas.test.ts`, `migrations/migrations.test.ts`), package.json + pnpm-lock.yaml (added `zod` ^4.6.7), docs/PROGRESS.md
Public APIs added/changed: `core` now exports everything listed in src/core/README.md (schemas + inferred types for every DATA-MODEL.md type, id and unit helpers, `safeParseReadable`/`parseOrThrow`, `migrate`/`loadWorkspace`, `CURRENT_SCHEMA_VERSION = 1`, fixtures).
Registry entries added: none
Tests: 40 added (47 total), all passing; `pnpm build` and `pnpm lint` green.

Notes (interpretations of types DATA-MODEL.md names but does not define — review in an architecture session if wrong):

- `UserSettings` = `{ theme, defaultProviderId, autosave, showFormulas }`; `Rule` (group security) = `FirewallRule { direction, action, protocol, fromPort?, toPort?, peer, description? }`.
- `ChaosEvent` = discriminated union on `kind`: nodeOutage, groupOutage, regionOutage, trafficSpike, packetLoss, latencyInjection, networkPartition (all with `id`, `atSec`, `durationSec?`). Attack scenarios (DDoS, …) can be added as new kinds without a migration.
- `EdgeMetrics`, `Finding` (`ruleId, severity, title, message, targetIds, fix?`), `TimePoint`, `InstanceType` (`id, vCpu, memGb, netGbps, costUsdPerHour`) defined in core.
- Open sets are validated strings, not enums: `RegionId` (kebab-case), `BehaviorId` (camelCase; `KNOWN_BEHAVIOR_IDS` lists ENGINE.md's), protocol/registry ids (`^[a-z0-9]+([.-][a-z0-9]+)*$`, which accepts both `http2` and `proto.http2` — DATA-MODEL's example and ARCHITECTURE's convention disagree; S03 should pick one).
- Edges gained optional `sourcePortId`/`targetPortId` for DATA-MODEL's "node ids (+ optional port ids)".
- Id prefixes: `proj_`, `board_`, `node_`, `edge_`, `grp_`, `snap_`, `flow_`, `evt_` (`proj_` and the last three are new; schemas enforce them).
- Saved docs get structural checks only (unique ids, references resolve, no group cycles, flows/events point at existing nodes/edges/groups). Semantic checks (flow shares sum to 1, SPOF) are left to review rules so half-finished designs still save. Saved-doc objects strip unknown keys; registry entries are strict (typos fail).
- `ComponentDefinitionSchema` checks `defaults` against `configSchema` and rejects an empty `docs.summary`.
- v0 is defined as the pre-versioned draft format (no `schemaVersion`, no/partial `settings`); v0→v1 adds both. `migrate` is pure (structuredClone), rejects newer versions, and checks each step bumps `schemaVersion`.
- Fixture defIds (`client.web`, `network.load-balancer`, `compute.app-server`, `database.postgres`) and protocol ids (`ip`, `tcp`, `tls13`, `http1`, `http2`, `postgres-wire`) are placeholders for S03 to match or rename.

Known gaps / follow-ups:

- Only `Workspace` carries `schemaVersion`; boards are separate documents with no version of their own. S06 (persistence) needs an export envelope or a board-level version — this is an architecture change to DATA-MODEL.md, so decide it there.
- The lockfile was out of sync with package.json before this session (`typescript` `^6.0.3` vs `~6.0.3`), so `pnpm install --frozen-lockfile` failed; `pnpm add zod` regenerated it.
- The connected folder blocks deletes from Claude's shell, so empty `src/core/{schemas,migrations}/.gitkeep` files remain and a failed in-place `pnpm install` left six empty `_tmp_*` files at the repo root — safe to delete.

Next suggested session: S03 — Registry and plugin API

---

## S03 — Registry and plugin API — 2026-10-31

Status: done
Changed: src/registry/{index.ts, define.ts, schemas.ts, discover.ts, catalog.ts, sources.ts, presets.ts, README.md, define.test.ts, registry.test.ts}, src/registry/components/{clients/client.ts, network/{dns,cdn,load-balancer,api-gateway}.ts, compute/{app-server,serverless-function}.ts, database/{sql,nosql}.ts, cache/cache.ts, messaging/message-queue.ts, storage/object-storage.ts}, src/registry/protocols/{tcp,tls13,http1,http2,grpc,websocket}.ts, src/registry/providers/generic.ts, src/registry/test-fixtures/{README.md, components/compute/dummy-worker.ts}, docs/PROGRESS.md
Public APIs added/changed: `registry` → `registry: Registry` (`get(id, kind?)`, `require(id, kind)`, `has`, `kindOf`, `sourceOf`, `list(filter?)`, `size`); `defineComponent|Protocol|Provider|Problem|Rule|Lesson`; `RegistryEntryError`, `RegistryLoadError`, `registryKindOf`, `REGISTRY_KINDS`; `createRegistry(entries)`, `discoverEntries(sourceGroups)`; `isAvailableOn(def, provider)`, `componentDisplayName(def, provider)`, `findUnresolvedReferences(registry)`; schemas/types `ProviderDefinition(Schema)`, `ProviderRegion`, `RuleDefinition(Schema)`, `RuleContext`, `RuleCheck`, `RULE_CATEGORIES`, `LessonDefinition(Schema)`, `RegistryProblemSchema`/`RegistryProblemDefinition`; types `EntryByKind`, `EntryInputByKind`, `AnyRegistryEntry`, `ListFilter`, `SourceGroup`, `DiscoveredEntry`. No other module's API changed.
Registry entries added: components `client.app`, `network.dns`, `network.cdn`, `network.load-balancer`, `network.api-gateway`, `compute.app-server`, `compute.serverless-function`, `database.sql`, `database.nosql`, `cache.in-memory`, `messaging.queue`, `storage.object`; protocols `tcp`, `tls13`, `http1`, `http2`, `grpc`, `websocket`; provider `generic`
Tests: 63 added (110 total), all passing; `pnpm build` and `pnpm lint` green.

Notes (decisions):

- Id convention settled: protocols use bare ids (`http2`, matching DATA-MODEL and edge stacks); everything else is dotted `<kind-or-category>.<name>`. Ids are unique across all kinds, so `registry.get(id)` needs no kind.
- Provider, rule and lesson schemas live in the registry (core had none); core's problem schema is reused with `docs` made required so every entry has `docs.summary`.
- `list` filters: `category` matches component and rule categories; `tag` matches entries with `tags`; `provider` keeps components that are available there (generic → all; cloud → has `providerNames[p]` or no `providerNames` at all) and the matching provider entry; other kinds ignore it.
- Discovery collects only objects created by a `define*` helper (WeakMap brand); a registry file must export at least one, of its folder's kind. Problems are discovered from `problems/*/index.ts` only.
- Entries are deep-frozen except Zod schemas and functions. Config knobs use `.describe()` for help text and `.meta({ advanced: true })` for advanced fields, for the S05 inspector.
- The "new file is picked up" check uses `test-fixtures/components/compute/dummy-worker.ts`, discovered with the same `discoverEntries` the app uses (the app globs don't match it). Writing a real file during a test was avoided: Vite resolves globs at transform time, and the connected folder blocks deletes.
- Generic instance types are `small|medium|large|xlarge` and `mem-medium|mem-large|mem-xlarge` (rounded m/r-class prices). Serverless instance types are memory sizes priced per hour of continuous execution.

Known gaps / follow-ups:

- Core's fixture uses defIds `client.web` and `database.postgres`; the registry ships `client.app` (one client with `platform: web|mobile`) and `database.sql` (`engine: postgres|mysql`). `network.load-balancer` and `compute.app-server` match. Update the core fixture in a core session, or the engine compile step will not resolve those two nodes.
- Port protocol lists reference ids not yet seeded: `ip` (in edge stacks), `udp`, `dns`, `http3`, `resp`, `postgres-wire`, `mysql-wire`, `cql`, `amqp`. `findUnresolvedReferences` reports them; tests only require `runsOn` to resolve. `tcp.runsOn` is `[]` until `ip` exists.
- No rules, lessons, problems or cloud providers yet (S12, S17, S19). The empty folders are discovered without error.
- `.gitkeep` files remain in the populated registry folders because the connected folder blocks deletes. They are safe to remove.
- Tests in this session ran on a Linux copy of the repo: the checked-in `node_modules` holds macOS-native rolldown bindings that don't load in the Linux sandbox.

Next suggested session: S04 — Canvas editor

---

## S04 — Canvas editor — 2026-10-31

Status: done
Changed: src/store/{index.ts, README.md, types.ts, commands.ts, connections.ts, clipboard.ts, graph-utils.ts, board-store.ts, context.ts, BoardStoreProvider.tsx, board-store.test.ts}, src/canvas/{index.ts, README.md, CanvasProvider.tsx, BoardCanvas.tsx, Palette.tsx, actions.ts, context.ts, dnd.ts, geometry.ts, layout.ts, palette-model.ts, shortcuts.ts, to-flow.ts, nodes/{ComponentNode,GroupNode,RegistryIcon}.tsx, canvas-logic.test.ts, Canvas.test.tsx}, src/app/{layout/AppShell.tsx, README.md}, src/test/setup.ts (ResizeObserver/DOMMatrixReadOnly stubs for React Flow in jsdom), e2e/canvas.spec.ts, vite.config.ts (`chunkSizeWarningLimit: 1500` for the lazy ELK chunk), package.json + pnpm-lock.yaml (added `zustand`, `immer`, `@xyflow/react`, `elkjs`, `lucide-react`), docs/PROGRESS.md
Public APIs added/changed: `store` — everything in src/store/README.md (`createBoardStore`, `BoardCommand`, `checkConnection`, `defaultProtocolStack`, `rankProtocols`, clipboard helpers, `boardStore`/`useBoardStore`/`useBoardStoreApi`/`BoardStoreProvider`, types `BoardDoc`, `BoardLayout`, `Rect`, `Subgraph`, plus re-exported core graph types). `canvas` — `CanvasProvider`, `Palette`, `BoardCanvas`, geometry/layout/shortcut helpers (src/canvas/README.md). `app` — `AppShell` now mounts the canvas. No other module's API changed.
Registry entries added: none
Tests: 43 added (153 total), all passing; `pnpm build` and `pnpm lint` green. e2e: `e2e/canvas.spec.ts` (F1) + shell spec pass.

F1 acceptance: checked in headless Chromium on the production build — 6 components dragged from the palette and 6 connections drawn in ~2 s (scripted), edges labelled HTTP/2 and postgres-wire; group-as-subnet, copy/paste, auto-layout, then 22 undos back to an empty board and 22 redos; no console errors. Dropping a node into a VPC and dragging the VPC carries the node; undo restores it.

Notes (decisions):

- Undo/redo uses Immer `produceWithPatches`: each command stores patches + inverse patches, so commands need no hand-written inverse. `batch` makes several commands one undo step (move of a mixed selection, auto-layout, multi-ungroup). A command that throws `CommandError` changes nothing (including a half-applied batch).
- The store keeps absolute positions; the canvas converts to React Flow's parent-relative positions. React Flow nodes are mirrored in local state during drags/resizes and committed with one command on drag/resize end.
- Connections: source port must be `out|both`, target `in|both`, and they must share a protocol. The default protocol is the shared one with the highest OSI layer (unregistered wire protocols count as 7), then multiplexing; the stack follows `runsOn`, preferring encrypted layers (`http2` → `['tcp','tls13','http2']`). Edges into a `queue` component are `sync: false`.
- Deleting a group deletes its contents (draw-tool convention); `ungroup` keeps them. Copy brings a group's contents; paste renumbers labels (`app-server-1` → `app-server-2`) and offsets 32 px per paste.
- Node labels come from the component name slug (`client-1`, `app-server-1`, `sql-database-1`).
- Icons: registry `icon` is a lucide name rendered with `lucide-react/dynamic` (unknown names fall back to `box`), so a new component's icon needs no UI change. This emits ~2,000 tiny lazy icon chunks in dist; only used icons are fetched.
- `canvas` may not import `core`, so `store` re-exports the graph types and `GROUP_KINDS` the UI needs.

Known gaps / follow-ups:

- **Group position/size is not saved.** Core's `Group` has no frame field, so frames live in `BoardDoc.layout.groupFrames` (undoable, in memory only). Groups still render around their contents after a reload, but empty groups and manual resizes are lost. Needs a core change + migration (e.g. `Group.frame?: {x,y,width,height}`) before or in S06 (persistence). I did not change core's public API in this session.
- No in-canvas rename, protocol switch or edge re-routing — inspector work (S05). The connection check shows a valid/invalid handle while dragging but not the reason text.
- Shortcuts are a window listener in `canvas` (ignores text fields). Move them to `app` if a global shortcut registry is built.
- The clipboard is in-app only (not the system clipboard, not shared between tabs).
- Node size is fixed (184×64); 300-node 60 fps not yet measured.
- Tests again ran on a Linux copy of the repo (the checked-in `node_modules` is macOS-native). **On the Mac run `pnpm install`** to pick up the five new dependencies.
- e2e needs `pnpm exec playwright install chromium` once per machine (unchanged).

Next suggested session: S05 — Inspector (schema-driven forms over `updateConfig`; add `updateNode`/`updateEdge` commands for label, scaling and protocol stack).

---

## S05 — Schema-driven inspector panel — 2026-10-31

Status: done
Changed: src/inspector/{index.ts, README.md, Inspector.tsx, Inspector.test.tsx, form/{model.ts, validate.ts, SchemaForm.tsx, model.test.ts}, panels/{NodePanel,EdgePanel,GroupPanel,ScenarioPanel,DocsView,common}.tsx, panels/use-dispatch.ts}, src/store/{index.ts, README.md, types.ts, board-store.ts, commands.ts, connections.ts, inspector-commands.test.ts}, src/app/layout/AppShell.tsx (mounts `<Inspector />`), docs/PROGRESS.md
Public APIs added/changed:

- `inspector` (new): `Inspector`, `SchemaForm`, `Field`, `buildFormModel`/`buildFields`/`buildField`, `defaultValueFor`, `inferUnit`, `humanize`, `issuesByPath`, `readableIssue`, `errorAt`, `setAtPath`, `getAtPath`, types `FieldModel`, `FieldKind`, `FieldMeta`, `FieldOverrides`, `SchemaFormProps`, `CommitResult`.
- `store` (**additive change to another module's API, approved by the user at the start of the session**): commands `updateNode`, `updateEdge`, `updateGroup`, `updateScenario` (+ types `NodeScalingPatch`, `EdgeConfigPatch`); `BoardDoc.scenario` (required; `emptyBoardDoc()` and `load()` fill it from the new `defaultScenario()`); `protocolStackOptions`, `edgeSharedProtocols`, `edgeProtocolStackOptions`, `checkProtocolStack`; re-exports of core's `NodeScalingSchema`, `AutoscaleSchema`, `EdgeConfigSchema`, `GroupSchema`, `FirewallRuleSchema`, `ScenarioSchema` and their types (the inspector may not import core). Nothing existing changed signature.
  Registry entries added: none
  Tests: 33 added (186 total), all passing; `pnpm build` and `pnpm lint` green.

F5 acceptance: every node config field comes from the component's Zod `configSchema` (Basic / Advanced split by `.meta({ advanced: true })`); each committed edit is one `dispatch` = one undo step (text/number commit on blur or Enter, Escape reverts; selects/switches/add/remove commit at once). Invalid values are validated against the whole schema before dispatch (so object-level refines such as autoscale `max ≥ min` and firewall `toPort ≥ fromPort` are caught), shown under the field with `role="alert"` + `aria-invalid`, and not sent; the store re-validates and its reason is shown too. Covered by `Inspector.test.tsx`.

Notes (decisions):

- Panels: Node (label; generated config; scaling = replicas, instance-type select built from the definition's `instanceTypes` with vCPU/GB/$ per hour, autoscale on/off with defaults min=replicas, max=4×, 60 %, 60 s; advanced config collapsed), Edge (stack picker lists every bottom-up stack for each protocol both ports share, following `runsOn`, encrypted first, plus handshake-RTT/encryption summary; sync switch; timeout, retries; backoff and pool size under Advanced; empty = clear), Group (label, kind, region select from the board provider's regions, security on/off with public flag and firewall-rule list), Board (nothing selected: users by region, peak multiplier, daily cycle, payload sizes, duration; seed under Advanced). Multi-selection shows a count only.
- Docs tab: component docs (summary, how it works, trade-offs, interview tips, threats/controls, ports), each protocol in the edge stack (top first, with OSI layer, RTTs, overhead), provider docs for the board. Groups have no registry docs, so their tab lists member components with their summaries.
- Labels/units come from the schema (`.describe`, `.meta({label, unit})`) or the key's unit suffix; panels annotate schemas they don't own (core scaling/edge/scenario) with `FieldOverrides` instead of editing core.
- Zod default messages are rewritten for people ("Must be ≥ 1", "Must not be empty", "Choose one of: …", record keys: `Key "x": …`); custom schema messages pass through unchanged.
- `updateGroup` validates the whole group with core's `GroupSchema`; `updateEdge` validates config with `EdgeConfigSchema.strict()` (unknown keys rejected); `updateScenario` validates the merged scenario with `ScenarioSchema`.

Known gaps / follow-ups:

- **Scenario is in the store but not saved yet** — S06 (persistence) should map `BoardDoc.scenario` ↔ core `Board.scenario`. The `defaultScenario()` values (1 000 users in `north-america`, 2× peak, 1 KB / 10 KB payloads, 60 s, seed 1) are placeholders for the scenario session to tune.
- Flows and chaos events are not editable (the board panel shows their counts); unions/discriminated unions render as "not editable here yet".
- Protocol stack picker only offers stacks for protocols the ports share; unregistered wire protocols (`postgres-wire`, `resp`) appear as single-layer stacks until S14 adds them.
- Region ids in "Users by region" are free text checked only for shape (geo table comes with engine/geo).
- The canvas edge label does not show the picked stack's name beyond what S04 already renders; no metrics (out of scope).
- Tests ran on a Linux copy of the repo (macOS-native `node_modules`); `pnpm e2e` was not run (no Chromium available in this session). No new dependencies.

Next suggested session: S06 — Workspace, tabs and persistence (persist `scenario` and group frames).

---

## S06 — Projects, board tabs, saving — 2026-10-31

Status: done
Changed: src/store/{workspace.ts, workspace-store.ts, WorkspaceStoreProvider.tsx, workspace.test.ts, workspace-store.test.ts, commands.ts, context.ts, index.ts, README.md}, src/persistence/{index.ts, README.md, adapter.ts, dexie-adapter.ts, save-file.ts, session.ts, test-utils.ts, save-file.test.ts, session.test.ts, dexie-adapter.test.ts}, src/app/{main.tsx, README.md, layout/AppShell.tsx, workspace/{index.ts, ProjectSidebar.tsx, BoardTabs.tsx, SnapshotsPanel.tsx, SaveStatus.tsx, Menu.tsx, notices.tsx, notice-context.ts, files.ts, Workspace.test.tsx}}, e2e/persistence.spec.ts (new), e2e/canvas.spec.ts (drop coordinates only), package.json + pnpm-lock.yaml (added `dexie` ^4.4.7, dev `fake-indexeddb` ^6.2.7), docs/PROGRESS.md
Public APIs added/changed:

- `store` (**additive; the store README already scheduled workspace/projects for S06**): `createWorkspaceStore`, `WorkspaceState`/`WorkspaceStore`/`WorkspaceResult`, `workspaceStore` (app instance, drives `boardStore`), `useWorkspaceStore`, `useWorkspaceStoreApi`, `WorkspaceStoreProvider`, `createAppStores()`; pure helpers `emptyWorkspaceData`, `normalizeWorkspace`, `graphDiff`, `uniqueName`, `newBoard`, `projectOfBoard`, `boardsOfProject`, `WorkspaceError`, constants, types `WorkspaceData`, `WorkspaceDeps`, `GraphDiff`, `ImportedBoards`, `ImportedProjects`; re-exports core `Board`, `Project`, `Snapshot`, `UserSettings` types; new `BoardCommand` `replaceGraph`. Behaviour change: `delete` (and `replaceGraph`) now drop scenario flow steps / chaos events that point at removed items, so a saved board always passes `BoardSchema`. Nothing existing changed signature.
- `persistence` (new): see src/persistence/README.md — `SaveFile` format, `workspaceFile`/`projectFile`/`boardFile`, `serializeSaveFile`, `saveFileName`, `parseSaveFile` (migrate + validate, strict or lenient), `importSaveFile`, `openWorkspace`, `startAutosave`, `createDexieAdapter`, `createMemoryAdapter`, `StorageAdapter`, `toWorkspaceData`, `BoardLayoutSchema`.
- `app`: `AppShell({ autosave? })`; `main.tsx` loads the workspace before the first render.
  Registry entries added: none
  Tests: 56 added (242 total), all passing; `pnpm build`, `pnpm lint`, `prettier --check src e2e` green. e2e: 4/4 pass (also 12/12 with `--repeat-each=3`).

F9 acceptance: `e2e/persistence.spec.ts` — (1) create 2 boards (drag nodes onto each, rename one, snapshot), wait for "Saved", reload: both tabs, names, node ids/labels, the snapshot and the last open tab return exactly; (2) export a project as JSON, import it in a fresh browser context: same 2 boards and nodes. Unit level: `session.test.ts` checks the reloaded `WorkspaceData` deep-equals the original (boards, scenario, snapshots, group frames, order), v0 data upgrades on load, and exported JSON re-imports on a fresh profile with identical ids and content.

Notes (decisions):

- **Save format** (one shape for IndexedDB and files): a Workspace doc (`schemaVersion`, `settings`, `projects`) plus `boards[]` and `layouts{boardId → {groupFrames}}`, with `format: 'sysdraw'` and `kind: workspace|project|board`. Boards share the file's `schemaVersion`, so core's existing migration chain runs on the whole file (S02's open question). **Future migrations that change Board must also migrate `boards[]`** — please record this in DATA-MODEL.md in the next architecture session.
- **Group frames are now saved** (S04's gap) without a core change: they travel as `layouts` next to each board (persistence-owned, validated by `BoardLayoutSchema`; an invalid layout is dropped with a warning, never the board). Snapshots hold only the graph (core `Snapshot`), so restoring a snapshot keeps frames for groups that still exist; others re-fit their contents.
- **Scenario is saved** (S05's gap): `BoardDoc.scenario` ↔ `Board.scenario`.
- Load is lenient, import is strict. On load, invalid boards are skipped and dangling refs repaired with warnings; anything migrated/repaired/unreadable is written to a `backups` table first, then the cleaned data is rewritten at the current version. Import rejects any invalid board with a readable reason and changes nothing.
- Import keeps project/board ids when free (fresh profile = identical), re-mints on collision; board files go into the open project as new tabs, project/workspace files add projects; names are made unique ("Board 1 2").
- Autosave: 600 ms debounce, writes only boards whose object changed (reference check — the store's immutable updates make this exact) plus the workspace row; deletes removed boards; honours `settings.autosave` (off → only Ctrl/Cmd+S or clicking the status saves); flushes on `visibilitychange: hidden`/`pagehide`. Status shown top-right (Saved / Unsaved changes / Saving… / Save failed). If IndexedDB is unavailable the app still runs, without saving.
- Undo history is kept per board while the app runs (switching tabs no longer loses it); it is not persisted. Restoring a snapshot is one undoable step ("Restore "name"").
- Rules: the only project can't be deleted; a project's only board can't be deleted (delete the project). Deleting the open tab opens its neighbour; opening a project reopens its last-used tab. Delete asks for a second click to confirm (in-menu, no browser dialog).
- UI: project sidebar (left) and board tabs (above the canvas) both support create, rename (double-click, F2 on a tab, or menu), duplicate, reorder (drag-and-drop, menu, Alt+Shift+←/→ on a tab), delete, Export JSON; Import JSON in the sidebar header. Snapshots popover on the tab bar: save with a name, list with "N changes since (+added −removed ~changed)" diff counts, restore, delete.
- e2e/canvas.spec.ts: the F1 drop points moved to two rows because the new sidebar narrows the canvas (the old x = 900 landed on the inspector). The F1 steps and assertions are unchanged.

Known gaps / follow-ups:

- **On the Mac run `pnpm install`** to pick up `dexie` and `fake-indexeddb`. Tests ran on a Linux copy of the repo (macOS-native `node_modules`); e2e ran in a separate Linux container against Playwright's Chromium.
- No cross-tab sync: two browser tabs open on SysDraw overwrite each other's saves (last writer wins). A BroadcastChannel/Dexie liveQuery guard is a small follow-up.
- No UI yet to browse or restore the `backups` table, nor to toggle `settings.autosave` (settings UI: S21).
- Snapshot diff counts nodes/edges/groups only (not scenario changes); snapshots don't store group frames or scenario.
- `lastResult` is saved as-is when present; no engine results exist yet.
- Prettier flags `.claude/settings.json` and `CLAUDE.MD` (not touched in this session).
- Leftovers from earlier sessions (`.gitkeep`s, `_tmp_*` files) are still there; nothing new was left behind.

Next suggested session: S07 — Engine core. Later, problems (S12+) that load reference designs onto boards should go through `workspaceStore.importBoards` / `createBoard` rather than writing to IndexedDB directly.

---

## S07 — Analytical simulation engine — 2026-10-31

Status: done
Changed: src/engine/{index.ts, README.md, simulate.ts, client.ts, worker.ts, worker-api.ts, test-fixtures.ts, simulate.test.ts, engine.test.ts, perf.test.ts}, src/engine/model/{types,compile,load,route,expr,latency,format,findings}.ts + latency.test.ts, src/engine/queueing/{mmc,node}.ts + mmc.test.ts, src/engine/behaviors/{index,types,loadBalancer,cache,queue}.ts, package.json + pnpm-lock.yaml (added `comlink` ^4.4.2), docs/PROGRESS.md
Public APIs added/changed: `engine` (new; listed in src/engine/README.md) — `runSimulation(board: SimInput, options?): Promise<SimResult>`, `disposeSimulationWorker()`, `simulate(input, registry, options?): SimResult`, `compile(graph, registry): Model`, `generateLoad(scenario, flows?): FlowLoad[]`, `inferFlow(options): Flow`, `INFERRED_FLOW_ID = 'flow_inferred'`, `route(loads, model, options): RoutePlan`, `combineCalls`, `nodeQueueing`, `mmc`/`erlangB`/`erlangC`/`expQuantileFactor`, latency helpers (`stageDist`, `fixedDist`, `sumDist`, `mixDist`, `quantile`, `percentiles`, `distMean`), `BEHAVIORS`, `defineBehavior`, `DEFAULT_ENGINE_OPTIONS`, `BOTTLENECK_UTILIZATION`, types `SimInput`, `EngineOptions`, `Model`, `CompiledNode`, `CompiledEdge`, `NodeStats`, `Expr`, `Op`, `Dist`, `Branch`, `FlowLoad`, `RoutePlan`, `RoutedFlow`, `Behavior`, `ComponentSource`. No other module's API changed.
Registry entries added: none
Tests: 44 added (286 total), all passing; `pnpm build`, `pnpm lint`, `prettier --check src/engine` green.

Done-when check (hand-computed values, all within 1%, in `simulate.test.ts` against a test registry with round-number perf models):

- Single server: λ = 50, μ = 100 ⇒ ρ = 0.5, T = 20 ms, p50/p95/p99 = T·ln 2 / ln 20 / ln 100, Lq = 0.5; M/M/2 at λ = 150: C = 4.5/7, T = 22.857 ms.
- 2 replicas behind LB (one node ×2, and two nodes): LB T = 1.190 ms, servers ρ = 0.8, T = 50 ms, Lq 6.4; flow p50/p95/p99 = 35.84 / 151.0 / 231.5 ms. One replica ⇒ ρ = 1.6 and listed as bottleneck.
- Cache in front of DB (cache-aside, read-through and explicit path give the same numbers): h = 0.9 ⇒ DB gets 10 of 100 rps, ρ = 0.2; flow p50/p95/p99 = 2.54 / 20.49 / 60.76 ms. Without the cache the DB is at ρ = 2.
- Expected values were computed independently in Python from the formulas; derivations are in the test comments.

Notes (decisions):

- **Queueing:** each replica is an M/M/c queue with c = `perf.maxConcurrencyPerInstance` and λ/replicas (so an LB splits across instances, and replicas without an LB are assumed evenly balanced). Reads and writes share the queue: μ = 1000/S̄ with S̄ weighted by the read/write rates; a read's response is Wq + S_read. Erlang C uses the stable Erlang B recursion with an early exit (c = 50 000 LBs stay cheap).
- **Saturation (ρ ≥ rhoCap = 0.99):** the queue is evaluated at ρ = 0.99; then `queue` adds fluid backlog wait (λ − cμ)·D/(2cμ) over `scenario.durationSec`; `reject` sets error = 1 − capacity/λ and passes only served traffic downstream (fixed-point iteration over the flows); `degrade` keeps latency capped with no errors. `utilization` is reported raw (can exceed 1).
- **Percentiles:** a node's response time is treated as exponential (exact for M/M/1). A path is a shifted exponential: θ = √ΣTᵢ², shift = ΣTᵢ − θ, which is exactly ENGINE.md's "sum of means + RSS of tail excess" and exact for one stage. LB splits and cache hit/miss form a mixture (≤ 32 branches, closest merged), percentiles by bisection on the mixture CDF.
- **Routing:** a flow is an expression tree (visit / seq / choice / async). Explicit `path` steps run in order and behaviors transform the rest of the path (cache hit ends it unless `cacheable: false`; after a queue it is async). **A flow with an empty `path` follows the graph**; with no flows at all one read flow `flow_inferred` (share 1, 0.1 rps per user, from every client node, users split evenly) is created. With no client nodes, traffic starts at root nodes (info finding). Sync calls from a node run sequentially (latencies add). Async edges are fire-and-forget, except into a `queue`, whose enqueue is waited for while its consumers run async.
- **Behaviors** are auto-discovered files (`import.meta.glob`) exporting `behavior = defineBehavior({...})` with hooks `routeOut` (graph walk), `routeRest` (explicit path), `cacheAsideHitRate`, `finish` (metrics). `loadBalancer`: one target, share ∝ target replicas for every algorithm. `cache`: fixed hit rate = `config.hitRate` if a number in [0, 1], else 0.8; cache-aside (caller → cache + caller → database/storage) guards only database/storage calls; read-through when the cache has out-edges; writes always go through. `queue`: consumers off the critical path; lag = (λ − Σ consumer capacity) × duration added to `queueDepth`.
- Clients are traffic sources (no queueing, 0 ms). Unknown `defId`s are 0 ms pass-throughs with a warning finding; cycles in the graph walk are cut with a finding naming the edge. Engine findings use rule ids `engine.compile` / `engine.route`.
- `runSimulation` sends only `{ graph, scenario, providerId }` to the worker; in jsdom (no `Worker`) it runs in-thread via a dynamic import. The worker chunk was checked with a throwaway Vite build using the engine as entry (registry + engine ≈ 175 kB); the app's `dist` has no worker yet because nothing imports the engine until S08.
- Determinism: no randomness anywhere; `scenario.seed` is unused until a stochastic mode exists. 300 nodes run in ~12 ms (`perf.test.ts`, budget 1 s).

Known gaps / follow-ups:

- **On the Mac run `pnpm install`** to pick up `comlink`. Tests ran on a Linux copy of the repo again (macOS-native `node_modules`). The worker path has not been exercised in a real browser yet — S08 should confirm it in the e2e run.
- Out of scope and returning 0 / ignored for now: network latency per edge (`perEdge.latencyMs`, `handshakeMs`; S10 geo + S14 protocols — `simulate` already composes a per-edge fixed latency hook that returns 0), cost (`costPerMonth`; S09), diurnal curves and region routing (S10), chaos events, retries/timeouts from `EdgeConfig`, autoscaling (S11). `regionId` is attached to compiled nodes but unused.
- Vertical scaling is not modelled: instance type is resolved (unknown ones fall back to the first, info finding) but μ ignores vCPU/`scaleCurve` (S09). `single-writer` stores scale reads and writes alike for now.
- The cache hit rate is fixed; `cache.in-memory`'s configSchema has no `hitRate` field, so in the app it is always 0.8 until the Zipf model (or a `hitRate` knob) arrives. `cdn` uses the `cache` behavior's hit rate; the `cdn`, `replicatedStore`, `shardedStore`, `rateLimiter`, `serverless` behaviors named in definitions are not implemented yet and are ignored.
- Consumers behind a queue still receive the full arrival rate (they show ρ > 1 if too slow) while the queue reports the backlog; pull-based throttling is a later refinement.
- Graph walks duplicate shared downstream subtrees per path (bounded by `maxVisits` = 20 000 with a finding); fine for 300 nodes, revisit if designs get very deep with heavy fan-in.
- `core`'s sample board still uses `client.web` / `database.postgres` (S03 gap): the engine simulates those nodes as pass-throughs with warnings.

Next suggested session: S08 — Metrics UI (call `runSimulation(boardDoc)` debounced 300 ms from the store/app; use `SimResult.explain` for the formula tooltips; `perFlow['flow_inferred']` is the flow to show when the scenario has none).

---

## S08 — Performance view (metrics UI) — 2026-11-01

Status: done
Changed: src/store/{simulation.ts, simulation.test.ts, SimulationStoreProvider.tsx, context.ts, index.ts, README.md}, src/app/{simulation/{runner.ts, runner.test.ts, useSimulationRunner.ts}, layout/{AppShell.tsx, AppShell.test.tsx}, README.md}, src/canvas/{overlay.ts, overlay.test.tsx, edges/ProtocolEdge.tsx, nodes/ComponentNode.tsx, BoardCanvas.tsx, to-flow.ts, README.md}, src/metrics-ui/{index.ts, README.md, MetricsDrawer.tsx, NodeDetail.tsx, FormulaValue.tsx, formulas.ts, metrics-ui.test.tsx}, e2e/performance.spec.ts (new), e2e/persistence.spec.ts (waits for the simulation before comparing node text), package.json + pnpm-lock.yaml (added `recharts` ^3.10.1), docs/PROGRESS.md
Public APIs added/changed:

- `store` (**additive change to another module's API, approved by the user at the start of the session**): `createSimulationStore`, `simulationStore`, `useSimulationStore`, `useSimulationStoreApi`, `SimulationStoreProvider`, types `SimulationState`/`SimulationStore`/`SimulationStatus`/`FocusRequest`; view helpers `utilizationLevel`, `UTILIZATION_THRESHOLDS`, `UTILIZATION_LEVEL_LABEL`, `UtilizationLevel`, `formatRps`, `formatMs`, `formatPercent`, `formatUsd`; re-exports of core `SimResult`, `NodeMetrics`, `EdgeMetrics`, `FlowMetrics`, `Finding`, `FindingSeverity`. Nothing existing changed signature.
- `metrics-ui` (new): `MetricsDrawer`, `NodeDetail`, `UtilizationMeter`, `LatencyChart`, `FormulaValue`, `nodeFormula`, `systemFormulas`, `flowFormula`, `flowName`, `bottleneckRows`, `INFERRED_FLOW_ID`, `INFERRED_FLOW_NAME`, types `FlowField`, `NodeField`, `SystemFormulas`.
- `canvas`: no export changes (overlays are internal; edges now use the custom `sdEdge` type).
- `app`: `AppShell({ autosave?, simulate? })` (`simulate` defaults to true).
  Registry entries added: none
  Tests: 33 added (319 total), all passing; `pnpm build`, `pnpm lint`, `prettier --check src e2e` green. e2e: 5/5 pass (new `performance.spec.ts`).

F7 acceptance (`e2e/performance.spec.ts`, production build, real Web Worker, no console errors): client → LB → app server is simulated automatically; edges show thickness and "HTTP/2 · 0 ms"; the drawer shows throughput 200 rps and p99 for the flow. Setting `north-america` users to 400 000 (80k rps against 10k rps capacity) turns the server red (`data-level="hot"`, "Overloaded" pill with ⚠) and lists it as a bottleneck; clicking it selects and zooms to the node and opens its detail (meter + p50/p95/p99 chart). Formula tooltips show `SimResult.explain` (ρ = λ/(c·μ) …) and the flow p99 formula; every numeric value in the drawer (4 KPIs + 5 flow cells + 9 node values) is a "show formula" button. Run re-simulates.

Notes (decisions):

- **Who runs the engine:** the store may not import `engine`, so `app/simulation/runner.ts` (composition root) subscribes to the board store (graph, scenario, providerId by reference), debounces 300 ms, calls `runSimulation`, and writes to the simulation store. Opening another board clears the result and runs at once; "Run" (`requestRun`) runs at once; a debounced run whose inputs are identical to the last run is skipped; results of superseded runs are dropped (`runId`). Moving nodes re-runs too (positions are part of the graph; ~ms in the worker).
- **Overlays read the simulation store inside `ComponentNode` / `ProtocolEdge`,** not React Flow node data, so a result arriving mid-drag never resets node positions. Node: 2 px border + pill in the utilisation colour (green < 60 %, amber < 85 %, red ≥ 85 % with an icon and "Overloaded" label — never colour alone), rps, p99 badge. Edge: width 1.5–8 px on a √ scale relative to the busiest edge; label "protocol · p50 latency"; clicking the label selects the edge.
- The red threshold (0.85) equals the engine's `BOTTLENECK_UTILIZATION`, so red nodes and the bottleneck list agree (the list only has `service` nodes, as the engine decides).
- The selected component (board selection) drives the detail panel. Results are kept in memory only; `Board.lastResult` is not written.
- Charts: Recharts horizontal bar chart (single hue, hover tooltip, sr-only caption) for p50/p95/p99. No time-series chart: the engine produces no `timeline` yet.

Known gaps / follow-ups:

- **On the Mac run `pnpm install`** to pick up `recharts`. Tests and e2e ran on a Linux copy of the repo (macOS-native `node_modules`); e2e used a local Playwright config pointing at the sandbox's Chromium (not committed).
- **Flow and system numbers have no `explain` in `SimResult`** (core schema), so their formulas are stated in `metrics-ui/formulas.ts` from the result's own numbers (e.g. availability = served/offered rps). The per-flow λ formula shows users and peak but not `rpsPerUser` for the inferred flow (engine default 0.1). Adding `explain` to `FlowMetrics` and `system` is a core + engine change for an architecture session.
- Edge latency and all costs are 0 until S10/S14 (network) and S09 (cost); the labels and tooltips already say so via `explain`.
- An idle node (0 rps) still shows its no-load p99 (the service time tail), e.g. "p99 92.1 ms" for an app server. Consider "idle" instead.
- `metrics-ui` hard-codes the inferred flow id `flow_inferred` (it may not import `engine`); keep it in sync with `INFERRED_FLOW_ID`.
- The overlay strip under a node can overlap an edge label that passes right below it.
- A `.s08tmp/` folder (the source tarball used to copy the repo into the sandbox) is left at the repo root because the connected folder blocks deletes; safe to delete.

Next suggested session: S09 — Scaling and cost (instance size → capacity, cost/month per node; the drawer's cost KPI and the node cost row will fill in automatically).

---

## S09 — Scaling models — 2026-11-01

Status: done
Changed: src/engine/{index.ts, README.md, simulate.ts, test-fixtures.ts, scaling.test.ts (new)}, src/engine/scaling/{vertical,pools,roles,spec,autoscale}.ts + scaling.test.ts (all new), src/engine/cost/cost.ts (new), src/engine/queueing/node.ts (rewritten on instance pools), src/engine/model/{types,compile}.ts, src/engine/behaviors/{loadBalancer,types}.ts, src/registry/components/{database/sql, database/nosql, cache/cache, storage/object-storage, compute/serverless-function, network/load-balancer}.ts, src/registry/README.md, src/inspector/panels/{ScaleActions.tsx, scale-actions.ts} (new), src/inspector/panels/NodePanel.tsx, src/inspector/scale-actions.test.tsx (new), src/inspector/README.md, e2e/scaling.spec.ts (new), docs/PROGRESS.md
Public APIs added/changed:

- `engine` (own module, additive): `verticalSpeedup`, `verticalScale`, `AMDAHL_PARALLEL_FRACTION`, `scaleSpecOf`, `buildPools`, `capacityForMix`, `poolUtilization`, `consistentHashImbalance`, `servingInstances`, `readersPerShard`, `SCALING_ROLES`, `scalingFields`, `roleValue`, `desiredReplicas`, `steadyStateReplicas`, `autoscaleTimeline`, `nodeCost`, `FALLBACK_PRICING`, `HOURS_PER_MONTH`, `SECONDS_PER_MONTH`, `LB_ALGORITHMS`, `DEFAULT_VIRTUAL_NODES`, `lbAlgorithm`, `targetWeight`; types `Pool`, `ScaleSpec`, `ScalingRole`, `VerticalScale`, `AutoscaleTick`, `AutoscaleTimelineOptions`, `NodeCost`, `Pricing`, `LbAlgorithm`. `CompiledNode` gained `scale`, `autoscale?`, `baseServiceTimeMs` (`serviceTimeMs` is now the size-adjusted value) and its `config` is now `{...def.defaults, ...node.config}`; `NodeStats` gained `replicas`, `pools`, `costPerMonth`; `Behavior` gained optional `hashVirtualNodes`. `simulate`/`runSimulation`/`nodeQueueing` signatures unchanged.
- `inspector`: no export changes (Scale actions are inside `NodePanel`).
- No other module's public API changed. `core` untouched.
  Registry entries changed (data only): config fields tagged with `.meta({ scaling: role })` in sql, nosql, cache, object storage, serverless; new fields `database.sql` `shards`, `shardKeySkew` (advanced) and `network.load-balancer` `virtualNodes` (advanced) — all `.default(...)`, so existing boards without them still validate (no migration).
  Tests: 39 added (358 total), all passing; `pnpm build`, `pnpm lint`, `prettier --check src e2e` green. e2e: 6/6 pass (new `scaling.spec.ts`).

F6 acceptance: `e2e/scaling.spec.ts` (production build, real worker): client → LB → app server at 6 000 rps shows 60 %; "+1 replica" in the inspector → 30 % and system cost $87 → $157 (node $140); "Size up" small → medium → 17 % and node cost $280; "Add read replica" is disabled for an app server with a reason. Unit level (`engine/scaling.test.ts`, hand-computed): doubling replicas halves ρ exactly and doubles cost; medium (2× vCPU, sublinear) gives ρ/1.818.
Single-writer tests: 80 writes/s keep the primary at ρ 0.8 with 0, 3, 7 read replicas and with 4 scaling replicas; 150 writes/s stay saturated (ρ 1.5) with 5 replicas; reads drop 2.4 → 0.8 with 2 replicas; only sharding (×2 ⇒ 0.75) or a bigger primary (Amdahl, 0.4875) raises write capacity. Mixed read/write pools checked against M/M/1 by hand.

Notes (decisions):

- **Data-driven roles.** The engine and the Scale actions never read field names; they look for `.meta({ scaling })` roles: `shards`, `keySkew`, `readReplicas`, `standby`, `storageGb`, `storageCopies`, `maxInstances`, `minInstances`. A new database tags its own fields and gets sharding/replicas/cost for free.
- **Vertical:** `perf.serviceTimeMs` is measured on the component's FIRST instance type; k = vCPU/baseline vCPU; μ × f(k) with `linear` f = k and `sublinear`/`single-writer` Amdahl f = 1/(0.1 + 0.9/k). Latency per request drops too (S/f).
- **Pools:** a node = instance pools, each instance its own M/M/c. Even replicas; consistent hash ⇒ hottest replica f = 1 + √(2 ln N/V) × average (V = LB `virtualNodes`, default 100); single-writer ⇒ per shard 1 primary (all writes + 1/(1+R) of reads) + R = readReplicas + (replicas − 1) read replicas; shards ⇒ hottest shard max(skew, 1/S). Node `utilization` = busiest instance; latency = traffic-weighted mean of (Wq + S); errors per saturated instance; capacity = λ at which the busiest instance hits ρ = 1 for the current mix.
- **LB algorithms:** round-robin/random/consistent-hash weight targets by instance count; least-connections by capacity (bigger instances get more).
- **Autoscaling:** analytical runs use the policy's steady state, replicas = clamp(⌈work/(c·target)⌉ per shard, min, max) on AVERAGE utilisation (like cloud target tracking); "capped at max" is explained. `autoscaleTimeline(policy, loadPerTick, …)` replays it tick by tick with warm-up and a scale-in cooldown (default 60 s) for S11; it is not wired to a run yet.
- **Serverless:** `maxInstances` role ⇒ one pool with c = concurrency limit × perf c; billed busy instances = λ_avg × S̄ (Little), at least `minInstances`.
- **Cost/month (730 h):** instance-priced ⇒ (serving instances + standbys) × $/h × provider `instancePriceMultiplier`; $0/h managed services ⇒ requests × provider `requestsUsdPerMillion`; + storage GB × copies (single-writer: primary + replicas + standby; else `storageCopies` role) × `storageUsdPerGbMonth`. Request/busy volumes use λ ÷ `peakMultiplier`. Prices come from the board's provider entry, `FALLBACK_PRICING` (= generic) if it isn't registered. Explain strings show every term.
- Quick actions: +1 replica (disabled while autoscaling owns the count), Size up/down within the instance family (`mem-*` vs plain, ordered by vCPU), Add read replica (`readReplicas` role, bounded by the schema's max), Shard ×2 (`shards` role). Each click = one store command = one undo step; failures show the store's reason in `role="alert"`.

Known gaps / follow-ups:

- **metrics-ui** (not touched): the system "Cost / month" tooltip appends the first service node's cost explain (`formulas.ts`), which now reads like that node's cost. Show the per-node breakdown there instead.
- Egress cost and edge `costPerMonth` are still 0 (S10 geo). Read-replica lag/stale reads, cold starts and the autoscaler's reaction over time are S10/S11.
- NoSQL `replicationFactor` and consistency affect storage cost only, not throughput; cache `replicasPerShard` is failover only; the message queue has no partitions knob, so queue partitions are not modelled.
- Hash imbalance applies within one target's replicas, not across several target nodes; LB weights use configured replicas even when targets autoscale.
- A node's percentiles still assume an exponential stage around the traffic-weighted mean (no mixture across pools), so a hot shard's tail is understated in node p99.
- The app now shows non-zero costs on every board; designs saved before S09 keep working (new config fields have defaults).
- Tests/e2e ran on a Linux copy of the repo (macOS-native `node_modules`); e2e used a local Playwright config pointing at the sandbox's Chromium (not committed). No new dependencies.
- A `.s09tmp/` folder (source tarball used to copy the repo) is left at the repo root because the connected folder blocks deletes; safe to delete.

Next suggested session: S10 — Global users and geo (fill `perEdge.latencyMs` and egress cost; the per-edge latency hook in `simulate.ts` is ready).

---

## S10 — Geography and real-world latency — 2026-11-01

Status: done
Changed: src/engine/{simulate.ts, index.ts, README.md, test-fixtures.ts, engine.test.ts, perf.test.ts}, src/engine/model/{expr,load,route}.ts, src/engine/behaviors/{types,index,loadBalancer}.ts + cdn.ts, dns.ts (new), src/engine/geo/{distance,diurnal,places,routing}.ts + geo.test.ts (new), src/core/schemas/result.ts, src/registry/{index.ts, README.md}, src/registry/geo/user-regions.ts + test (new), src/registry/providers/generic.ts, src/registry/components/network/dns.ts, src/inspector/{panels/ScenarioPanel.tsx, Inspector.test.tsx, README.md}, src/inspector/geo/{UsersMap.tsx, users-model.ts, users-model.test.ts, world-land.ts} (new), src/canvas/{to-flow.ts, nodes/GroupNode.tsx, canvas-logic.test.ts, README.md}, src/metrics-ui/{MetricsDrawer.tsx, formulas.ts, index.ts, metrics-ui.test.tsx, README.md}, e2e/geo.spec.ts (new), e2e/{scaling,performance}.spec.ts (users input renamed), docs/PROGRESS.md
Public APIs added/changed:

- `core` (**additive, approved by the user at the start of the session**): `SimResult.perRegion?: Record<userRegionId, RegionMetrics>`; `RegionMetricsSchema` / `RegionMetrics` (name, users, rps, p50/p95/p99, errorRate, networkMs, servedFrom?, explain). Optional, so saved results and boards need no migration.
- `registry` (**additive, approved**): `USER_REGIONS`, `UserRegionSchema`, `UserRegion`, `userRegion(id)`. Data only: the generic provider now has 26 regions (11 old ids unchanged); `network.dns` gained `behaviors: ['dns']`.
- `engine` (own module, additive): geo exports (see src/engine/README.md) — `haversineKm`, `propagationRttMs`, `netBetween`, `MEASURED_RTT_MS`/`measuredKey`, constants (`FIBRE_KM_PER_MS` 200, `ROUTE_FACTOR` 1.5, `PER_HOP_OVERHEAD_MS` 1, `EARTH_RADIUS_KM`), `DIURNAL_CURVE`/`DIURNAL_MEAN`/`diurnalFactor`/`diurnalPeak`, `buildGeoModel`, `findCloudRegion`, `cloudPlace`/`userPlace`/`edgePlace`, `placeOf`, `selectCalls`, `INTER_REGION_PRICE_FACTOR`, types `Place`, `NetHop`, `GeoModel`, `GeoWalk`, `RegionLoad`, `GeoPolicy`. Changed shapes: `FlowLoad.byRegion`, `RoutedFlow.regionId?`, `route(loads, model, options, geo?)`, `Expr` visit `net?`, `Behavior.placement? / geoRoutes? / dnsPolicy?`. `simulate`/`runSimulation` signatures unchanged.
- `metrics-ui`: `regionFormula`, `regionRows`, types `RegionField`, `RegionMetrics`. `inspector`, `canvas`: no export changes.
  Tests: 31 added (389 total), all passing; `pnpm build`, `pnpm lint`, `prettier --check src e2e` green. e2e: 7/7 pass (new `geo.spec.ts`; also 14/14 with `--repeat-each=2`).

F8 acceptance (`e2e/geo.spec.ts`, production build, real worker): client → LB → app server wrapped in a Region group set to us-east; users 6 000 North America + 4 000 India (40 %) set on the scenario map. "Latency by user region" shows both served from us-east and India's p50 ≈ North America's + 179 ms (asserted 150–210 ms; model: India → us-east 218.2 ms vs NA → us-east 38.8 ms). Adding LB2 + server2 in an ap-south Region group, connected to the same client: India is served from ap-south and its p50 drops by > 150 ms to within 15 ms of North America's. Unit level (`engine/geo/geo.test.ts`, distances computed independently in Python): the p50 gap equals the RTT gap exactly, per-node rps split 60/40 between the stacks, ap-south outage fails India back to us-east, CDN/DNS/replication/egress/read-local numbers.

Notes (decisions):

- **Where the data lives.** Cloud regions = each provider entry's `regions` (lat/long; engine falls back to generic for ids the board's provider lacks). User regions = registry `USER_REGIONS` (9: north-america, latam, europe, africa, middle-east, india, east-asia, se-asia, oceania; population-weighted lat/long, representative UTC offset, last-mile RTT 15–40 ms). Unknown ids in old scenarios are kept, shown as "(unknown)", 0 ms, always at peak, with an info finding.
- **RTT** = 2 × 1.5 × d / 200 km/ms + 1 ms per hop between two different places (+ the user's last mile on a user hop); d = haversine. A request/response over one edge costs one RTT. Same cloud region ⇒ 0 ms (sub-ms intra-region hops are left to S14 with handshakes). `MEASURED_RTT_MS` (empty) overrides the formula per region pair.
- **Geo is active only when ≥ 1 node is in a known cloud region** (nearest enclosing group with `regionId`). Otherwise every hop is 0 ms as before, with an info note when users are in several regions. Old boards keep their numbers (single-region diurnal = factor 1; all existing tests unchanged except the behaviour catalogue).
- **Placement:** clients = the user region's point; nodes with a region = that region; CDN and DNS (`placement: 'edge'`) = an edge PoP at the user's point (users pay only the last mile; a CDN miss travels PoP → origin over the backbone); unplaced nodes sit where their caller is.
- **Routing per user region.** With geo active each (flow, user region) is routed separately. A client (geo-DNS), or a node whose behavior has `geoRoutes` (LB → global LB, CDN → origin), whose targets span ≥ 2 cloud regions sends a request to ONE region: nearest healthy by RTT; a DNS node the client calls can switch the policy (`failover` = first healthy in edge order, `weighted`/`simple` = even split). Targets without a region are always called. Healthy = not named by a `regionOutage` event or a region-kind `groupOutage` (the analytical run treats every event as active — worst case; the chaos timeline is S11+). Failover and "every region down" raise findings.
- **Read-local:** for reads, sync calls to the same data-store `defId` in several regions keep only the nearest healthy copy. **Store → store edges are replication**: reads never travel them (an inferred read flow no longer loads a replica through its primary — behaviour change, more correct); their edge latency = replication lag = RTT/2 + Wq + S_write of the target, with an info finding when cross-region.
- **Daily cycle:** `usersByRegion` = users at each region's local peak. Curve: 24 hourly factors (peak 1.0 at 20:00, 0.26 at 04:00), linear in between. On ⇒ the run evaluates the busiest UTC moment (15-min grid) and each region gets users × f(local time); off ⇒ all regions peak together. Per-region explain shows the UTC/local time and factor.
- **Edges:** latency = rps-weighted mean hop RTT over user regions (explain = the heaviest hop's formula); cost = egress at the average rate (rps ÷ peakMultiplier): internet (user/edge hops) = response bytes × `egressUsdPerGb`; inter-region (incl. CDN → origin) = request + response bytes × egress × 0.25. System cost = Σ nodes + Σ edges; its tooltip now says so (fixes S09's misleading cost tooltip).
- **UI:** Board panel → "Users": static world map (Natural Earth 1:110m land, pre-simplified into a 15 kB SVG path — no new dependency), a marker per user region (area ∝ share, click = edit) and a violet square per Region group's cloud region; one number input per region ("North America users"; 0 removes the key); every edit = one `updateScenario`. Daily cycle / peak multiplier keep the schema form with clearer help. Region group headers show their region id or an amber "Pick a region". Metrics drawer: "Latency by user region" table (rps, served-from, network, p50, p99, errors when any), all formula buttons.
- Perf: 300 nodes in two regions × 9 user regions with the daily cycle ≈ 90 ms (`perf.test.ts`, budget 1 s).

Known gaps / follow-ups:

- **docs:** DATA-MODEL.md / ENGINE.md should record `SimResult.perRegion`, the user-region table's home (registry, not engine/geo as core's `RegionIdSchema` comment says) and the replication-edge rule, in the next architecture session.
- Only the generic provider exists, so AWS/GCP/Azure region codes (us-east-1…) resolve only once those provider files land (S12); until then they show "Unknown region".
- Health is static: no DNS TTL failover delay, no partial outages, no health from saturation; `networkPartition` / `packetLoss` / `latencyInjection` events are not applied (chaos session).
- No per-hour timeline (`SimResult.timeline`) of the daily cycle yet; costs use ÷ peakMultiplier but not the daily-cycle mean (`DIURNAL_MEAN` is exported for that).
- Writes in a multi-region design call every placed store they are wired to (no "write to primary" semantics beyond read-local); explicit write flows are the way to model them.
- `perRegion` explains are engine strings; percentile explains per region are short. Node percentiles stay per node (not per user region).
- e2e filters Chromium's `/favicon.ico` 404 (the app has no favicon); other long specs could hit the same.
- Tests and e2e ran on a Linux copy of the repo (macOS-native `node_modules`); e2e used a local Playwright config pointing at the sandbox's Chromium (not committed). No new runtime or dev dependencies, so no `pnpm install` needed for this session.
- A `.s10tmp/` folder (the source and change tarballs used to copy the repo) is left at the repo root because the connected folder blocks deletes; it is git-ignored (`.*tmp`) and safe to delete.

Next suggested session: S11 — Chaos and real-life conditions (apply outage/partition/packet-loss/spike events over a timeline; `buildGeoModel().unhealthy` and `selectCalls` are the hooks for region failover with DNS TTL delay).

---

## S11 — Failures over time — 2026-11-01

Status: done
Changed: src/core/schemas/{scenario,graph,result}.ts + schemas.test.ts, src/core/README.md; src/engine/{simulate.ts, index.ts, README.md, perf.test.ts}, src/engine/model/{evaluate.ts (new), types, compile, findings, latency}.ts + latency.test.ts, src/engine/queueing/node.ts (exports `effectiveReplicas`), src/engine/geo/distance.ts, src/engine/chaos/{events.ts, timeline.ts, timeline.test.ts} (new; the now-unneeded `chaos/.gitkeep` can be deleted); src/store/{simulation.ts, simulation.test.ts, index.ts, README.md}; src/canvas/{overlay.ts, overlay.test.tsx, nodes/ComponentNode.tsx, edges/ProtocolEdge.tsx, README.md}; src/metrics-ui/{FailuresPanel.tsx, chaos.ts, failures.test.tsx} (new), {MetricsDrawer.tsx, index.ts, README.md}; src/inspector/panels/EdgePanel.tsx (labels for the two breaker fields only); e2e/chaos.spec.ts (new); docs/PROGRESS.md
Public APIs added/changed (**additive changes to other modules, approved by the user at the start of the session**; nothing removed or renamed, no migration — every new field is optional):

- `core`: ChaosEvent kinds `hotKey` (nodeId, share), `dependencySlow` (nodeId, factor), `diskFull` (nodeId), `coldStartBurst` (nodeId?, addedMs?); `CHAOS_EVENT_KINDS`; `EdgeConfig.breakerErrorThreshold?` (ratio > 0) and `breakerOpenSec?`; `TimePoint.nodes?` / `edges?` / `activeEventIds?` with `NodeTickSchema` (utilization, rpsIn, errorRate, p99Ms, replicas, state up/degraded/down), `EdgeTickSchema` (rps, errorRate, breaker?), `NODE_TICK_STATES`, `BREAKER_STATES`; `SimResult.timelineEvents?` with `TimelineMarkerSchema` / `TIMELINE_MARKER_KINDS` (chaos-start/-end, detected, failover, breaker-open/-close, scale-out/-in).
- `store`: simulation store `playback` `{ tick, playing }`, `setTick`, `play`, `pause`, `advance`; `playbackPoint(result, playback)`; types `Playback`; re-exports `ChaosEventSchema`, `CHAOS_EVENT_KINDS`, `ChaosEvent`, `ChaosEventKind`, `TimePoint`, `TimelineMarker`, `NodeTick`, `EdgeTick`.
- `metrics-ui`: `FailuresPanel`, `CHAOS_KIND_META`, `buildChaosEvent`, `emptyDraft`, `chaosEventLabel`, `chaosWhen`, `boardRegions`, `eventSpans`, `PLAYBACK_MS_PER_TICK`, types `ChaosDraft`, `ChaosKindMeta`, `ChaosParam`, `ChaosTarget`.
- `engine` (own module): `evaluate`, `expectedAttempts`, `retrySuccess`, `timeoutProbability`, `RETRY_BACKOFF_BASE_MS`, `runTimeline`, chaos helpers + constants (see src/engine/README.md); `EngineOptions.timeline` (default true) and `maxTimelineTicks` (600); `CompiledEdge.config`; `NetHop.ends?`; engine findings may use `engine.chaos`. `simulate` / `runSimulation` signatures unchanged.
- `canvas`, `inspector`, `app`: no export changes.
  Registry entries added: none.
  Tests: 48 added (437 total), all passing; `pnpm build`, `pnpm lint`, `prettier --check src e2e docs` green. e2e: 9/9 pass (new `chaos.spec.ts`; also 4/4 with `--repeat-each=2`).

Done-when check:

- **Killing one AZ of a 2-AZ deployment shows a dip and recovery.** Unit (`engine/chaos/timeline.test.ts`, client → LB → app in AZ a + app in AZ b, 60 rps): availability 100 % until t = 20 s, exactly 50 % from 20 s to 49 s (the LB still sends half the traffic to the dead AZ until its health checks — 10 s × 3 — remove it), 100 % from 50 s, with AZ b going from ρ 0.3 to 0.6; markers `chaos-start` at 20 and `detected` at 50; finding "Dip and recovery … recovered to ≥ 99% at 50 s (30 s …)". Variants: client retries (2) hide most of the dip (87.5 % = 1 − 0.5³, at 1.75× calls); with autoscaling the survivor launches a 2nd replica at 50 s, it serves after its 15 s warm-up, and the p99 spike drains. e2e (production build, real worker): the same design built in the UI, AZ killed from the new editor; scrubbing shows availability 100 % → 50 % → 100 %, the dead server red-dashed with "Down", the warning in the notes, no console errors.
- **Killing the only DB shows an outage.** Unit: client → LB → app ×2 → single DB; DB down 30–50 s ⇒ availability exactly 0 for those ticks and back to 100 % after; error finding "Outage … fell to 0% from 30 s to 50 s (20 s) … Requests kept reaching "db" while down — nothing took over (single point of failure)". Without an end: 0 % until the end of the run. e2e: same in the browser (readout 0 %, DB `data-state="down"`, "Error: Outage", Play advances the readout).

Notes (decisions):

- **One model, two uses.** Steps 4–6 of `simulate` moved into `model/evaluate.ts` (propagation, fixed point, latency/success per routed flow) and every timeline tick calls the same function with a `Perturbation` (down nodes, failed writes, patched nodes, carried-over wait, added latency per node/edge, open breakers, cut hops). The refactor left all 389 previous tests unchanged.
- **Retries/timeouts now apply in the analytical run too** (they were ignored before): attempts A = (1 − (1 − a)^(r+1))/a, success 1 − (1 − a)^(r+1), P(timeout) ≈ e^(−τ/T̄), timed-out work still loads the target, latency = mixture over the answering attempt (failed attempt costs τ or T̄, + backoff 100 ms fixed / 100·2^(k−1) exp). With no failures and no `timeoutMs` the numbers are exactly the old ones. **Only explicit `timeoutMs` counts** — there is no engine default timeout yet, so an overloaded `queue` node shows rising latency rather than errors unless the edge has a timeout.
- **The headline (steady-state) numbers are unchanged**: still all-events-as-worst-case for region outages (S10) and no effect from the other event kinds. The timeline is computed only when the scenario has events (so ordinary edits cost nothing extra).
- **Ticks:** 1 s up to 600 ticks, else ⌈D/600⌉ s. State carried over: down streaks → LB eviction after `healthCheckIntervalSec × unhealthyThreshold` (only while one of that LB's targets is up; with all down it keeps trying them all); region outages → routing leaves the region after the DNS TTL (max `ttlSec` of the board's DNS nodes, else 60 s); `queue`-saturated backlog (λ − capacity per s, wait = backlog/capacity, dropped when the node dies); autoscaling (target tracking per tick from the baseline steady state, `warmupSec`, 60 s scale-in cooldown); breakers (closed → open when failures over the last 10 s ≥ threshold; open for `breakerOpenSec` from the next tick, failing fast with no load on the target; one half-open trial tick); error rates seed the next tick (so feedback like a retry storm carries over). Region-outage nodes are down (fail) from the start, not just unrouted.
- **Event semantics:** packet loss = +(1 − (1 − p)^⌈(req+res bytes)/1460⌉) × 200 ms per hop (all edges if no edge); latency injection on a node delays its answers without using its capacity (vs `dependencySlow`, which multiplies service time and so cuts capacity); hot key raises a sharded node's hottest-shard share (an unsharded node gets an info finding); cold-start burst adds `addedMs` (else the component's `coldStartMs`, else 1 s) × the share still cold, fading over the duration (default 30 s), on one node or every compute node; partitions cut cloud ↔ cloud hops between the two regions.
- **Speed:** unchanged ticks reuse the previous evaluation; queueing results are cached per (node object, rps) across ticks; `latency.compact` gained a single-branch fast path and a heap-based closest-pair merge that reproduces the old merge order exactly (randomised equivalence test). 300 nodes × 60 ticks with an outage, a spike, retries and breakers on 296 edges ≈ 400–700 ms here (`perf.test.ts`, budget 1 s); the saturated shared DB in that test defeats tick reuse — it is the worst case.
- **UI:** the drawer gets a full-width "Failures over time" section: event list (remove = one undo step) + a collapsed "Add chaos event…" form (collapsed so node names do not appear twice on the page — existing e2e use `getByText(<label>)`); two single-series line charts on a shared time axis (availability %, p99) per the dataviz rule against dual axes, with shaded event spans, dashed markers, the current tick line, hover tooltips and click-to-scrub; a clickable marker list and a "Show as table" view; Play (150 ms per simulated second) / slider / "Steady state". Scrubbing colours the canvas: node pills and borders from that tick, "Down" pill + red dashed border, "N% err" pill, autoscaled replica badge; edges sized by that tick's rps, dashed with "breaker open/half-open", red with "N% fail" at ≥ 50 % failures — always text, never colour alone.
- Edge inspector: the two breaker fields appear automatically (schema-driven form); only labels/help were added, under Advanced.

Known gaps / follow-ups:

- **docs:** ENGINE.md / DATA-MODEL.md should record the new event kinds, breaker fields, `TimePoint.nodes/edges/activeEventIds`, `SimResult.timelineEvents`, and the evaluate/timeline split, in the next architecture session. src/engine/README.md is 32 lines (it already was before S11; the convention is 30).
- No default timeout (see above); connection-pool exhaustion and threads blocked on slow dependencies are not modelled (a slow DB does not reduce the app server's capacity); cold starts add latency, not capacity loss.
- LB health checks: no "healthy threshold" on recovery (a target is re-added the tick it comes back); one detection delay per LB for all its targets; global LBs and clients use the DNS TTL for region failover.
- Hot key only affects sharded nodes (`shards` role); consistent-hash replicas are not keyed by it.
- Retries can re-pick a different LB target only when the retrying edge is upstream of the LB (client → LB); retries on LB → target edges retry the same target.
- Timeline markers/labels come from the engine as plain strings; the editor has its own label function (metrics-ui may not import the engine) — keep `chaos.ts` and `engine/chaos/events.ts` labels in step.
- The drawer body is still 240 px high, so the Failures panel needs scrolling; a resizable drawer would help.
- Tests and e2e ran on a Linux copy of the repo (macOS-native `node_modules`); e2e used a local Playwright config pointing at the sandbox's Chromium (not committed). No new dependencies, so no `pnpm install` needed.
- A `.s11tmp/` folder (the source tarball used to copy the repo) is left at the repo root because the connected folder blocks deletes; it is git-ignored (`.*tmp`) and safe to delete, as are `.s08tmp`–`.s10tmp` if still there.

Next suggested session: S12 — Cloud providers (AWS/GCP/Azure registry entries; region codes then resolve for geo and chaos region events).

---

## S12 — AWS, GCP, Azure providers — 2026-11-01

Status: done
Changed: src/registry/{schemas.ts, catalog.ts, index.ts, provider-tools.ts (new), README.md, define.test.ts, registry.test.ts, providers.test.ts (new)}, src/registry/providers/{generic.ts, aws.ts (new), gcp.ts (new), azure.ts (new)}, src/registry/components/messaging/{message-queue.ts, pubsub-topic.ts (new), event-stream.ts (new)}, src/registry/components/database/{aurora.ts (new), spanner.ts (new)}; src/store/{commands.ts, inspector-commands.test.ts, README.md}; src/engine/{simulate.ts, index.ts, README.md, provider.test.ts (new)}, src/engine/cost/cost.ts, src/engine/model/{findings.ts, limits.ts (new), names.ts (new)}; src/canvas/{to-flow.ts, palette-model.ts, Palette.tsx, nodes/ComponentNode.tsx, canvas-logic.test.ts, README.md}; src/inspector/{panels/NodePanel.tsx, panels/ProviderInfo.tsx (new), provider-info.test.tsx (new), README.md}; src/app/{layout/AppShell.tsx, workspace/ProviderSwitcher.tsx (new), workspace/ProviderSwitcher.test.tsx (new), workspace/index.ts, README.md}; e2e/providers.spec.ts (new); docs/PROGRESS.md
Public APIs added/changed (**additive changes outside registry approved by the user at the start of the session**; nothing removed or renamed; `core` untouched; no migration — saved boards already carry `providerId`):

- `registry` (own module): provider schema gains `pricing.asOf` (required ISO date) and `pricing.region`, region `genericId?`, `instanceFamilies` (generic size → provider VM: name, vCPU, GB, $/h; default []), `services` (by component id: `icon`, `instanceNamePrefix`, `instancePriceMultiplier`, `instancePrices`, `requestsUsdPerMillion`, `storageUsdPerGbMonth`, `limits`, `nearest`, `note`; default {}). New exports: `PROVIDER_ONLY_TAG`, `isProviderOnly`, `componentIcon`, `providerService`, `instancePrice`, `servicePricing`, `serviceLimits`, `mapRegion`, `mapRegionId`, `planProviderSwitch` + types (`InstancePrice`, `RegionMapping`, `ProviderSwitchPlan`, `SwitchRelabel`, `SwitchWarning`, `SwitchRegion`, `ProviderService`, `ServiceLimit`, `LimitCheck`, `ProviderInstanceFamily`, `ProviderInstanceSize`) and their schemas. `isAvailableOn` / `componentDisplayName` moved to provider-tools.ts (same signatures); `isAvailableOn` now hides `provider-only` components on every other provider **including generic** (behaviour change).
- `store`: `BoardCommand` `{ type: 'setProvider', providerId }` — sets `doc.providerId` and moves Region groups' `regionId` and `regionOutage` / `networkPartition` event regions to the same metro (nearest region when none); one undo step; label "Switch provider to <id>".
- `engine`: `Pricing.instance?` / `source?`; `exceededLimits`, `providerLimitFindings`, `LimitHit`; engine finding rule id `engine.limits`. `simulate`/`runSimulation` signatures unchanged.
- `canvas`: `ComponentNodeData.unavailableOn?`; `PaletteSection.items[].icon`. `inspector`: no export changes. `app/workspace`: `ProviderSwitcher`.
  Registry entries added: providers `aws`, `gcp`, `azure`; components `messaging.topic` (SNS / Pub/Sub / Event Grid), `messaging.stream` (Kinesis Data Streams / Managed Service for Apache Kafka / Event Hubs), `database.aurora` (AWS only), `database.spanner` (GCP only). `messaging.queue`'s GCP name is now "Pub/Sub (pull subscription)" (Pub/Sub is the topic's name).
  Tests: 58 added (495 total), all passing; `pnpm build`, `pnpm lint`, `prettier --check src e2e docs` green. e2e: 10/10 pass (new `providers.spec.ts`).

F4 acceptance (`e2e/providers.spec.ts`, production build, real worker): client → app server → object storage, 30 000 users (6 000 rps peak, 3 000 average). Generic: "Object Storage", node cost $3,177 (3 000 × 2.628 M s × $0.40/M + 1 000 GB × $0.023), no provider panel. Picking AWS opens a review ("Object Storage → S3", "App Server → EC2", price table as of 2026-10-01); after "Switch to AWS" the nodes read S3 / EC2 with new icons, the cost tooltip names "AWS price table (us-east-1, as of 2026-10-01, approximate)", the inspector lists S3's limits with "GET/HEAD per prefix 5,500 requests/s · Exceeded", the notes show the `AWS limit` warning, and EC2 costs $74 (m7i.large) vs $70 generic. Azure: Blob Storage $3,960 ($0.50/M, $0.018/GB) with the 20,000 requests/s account limit and no S3 limits; GCP: Cloud Storage $3,174. One Ctrl+Z goes back to Azure. Every price table carries an "as of" date (`pricing.asOf` is required by the schema; a test checks all four). Unit level: hand-computed costs in `engine/provider.test.ts` (EC2/GCE/generic, RDS $124.83 + $11.50, DynamoDB $65.70 + $24.99, API Gateway $91.98 vs $10.51); Lambda concurrency 2 000 > 1 000 and DynamoDB 1 500 writes/s on one partition (or 4 partitions with 0.8 skew) raise warnings, 2 partitions don't; region mapping distances checked in Python.

Notes (decisions):

- **Where provider data lives.** Product names stay in each component's `providerNames` (every generic component names a product on all three clouds — a test enforces it); everything else provider-specific (VM families, per-service prices, limits, icons, regions) lives in the provider file, so adding a provider or changing a price touches one file. Provider-only components carry the `provider-only` tag and one `providerNames` key; their provider's `services[id].nearest` names the generic fallback shown when switching away.
- **Prices.** A node keeps its generic size id (`small`, `mem-large`); the engine asks `instancePrice(provider, componentId, size)`: service `instancePrices[size]` (RDS db.m6i.\*, ElastiCache cache.r6g.\*, Bigtable nodes, Lambda/Functions per busy hour, Kinesis shard, Event Hubs TU, ALB) else the provider family size × the service premium (e.g. Cloud SQL ≈ 1.45 × N2), else the component price × `instancePriceMultiplier` (generic, Aurora/Spanner which carry their own prices). A $0/h price makes a service request-priced (DynamoDB on-demand blended $0.25/M, Cosmos DB $0.50/M). Per-service request/storage prices override the board defaults. Explain strings name the provider instance and "price table, region, as of date".
- **Simulated speed is unchanged by a switch** (family sizes have the generic presets' vCPU/GB — tested); only names, icons, prices, limits and regions change, so comparing providers compares cost and limits, not made-up performance differences.
- **Limits** are registry data with an optional check (`config` field > value, or λ total/read/write per node / hottest shard λ × max(1/S, skew) / replica > value) and an optional `when` (e.g. SQS FIFO). Exceeding one is an `engine.limits` warning ("default quota: request an increase" vs "hard limit: spread the load"); the run does not throttle. Limits without a check (item size, vCPU quotas) are shown for reference in the inspector.
- **Regions.** Each cloud region has `genericId` when it is in the same metro as a generic region; switching maps old → generic → new, and falls back to the nearest region by great-circle distance (marked "nearest" in the review), e.g. GCP us-central1 → AWS us-east-2.
- **Switcher UX.** Top bar select (Generic / AWS / GCP / Azure). An empty board switches at once; otherwise a review dialog lists renames, region moves, "no equivalent" warnings (role="alert"), limits that will be checked and the price-table date, then one `setProvider` command. Nodes on a provider that lacks their component get an amber "No AWS equivalent" badge (text, not colour only) and an engine warning; they keep simulating with their own model.
- Icons are lucide stand-ins chosen per product (e.g. S3 `package`, Blob `hard-drive`, Cosmos DB `orbit`), not the providers' official icons (trademarked artwork; a test checks every icon name exists in lucide).

Known gaps / follow-ups:

- **Prices are approximate list prices compiled for 2026-10-01 from published pricing, not re-checked live in this session**; spot-check before quoting real numbers. Not modelled: Lambda's $0.20/M request fee, ALB LCUs, Front Door base fee, Kinesis PUT units, S3/GCS/Blob write vs read request prices (read price used), DynamoDB/Cosmos read vs write prices (blended), free tiers and discounts. DynamoDB/Cosmos storage is priced per copy ($0.25 ÷ 3) so the default replication factor 3 gives the list price.
- Limits don't throttle or fail requests yet (findings only); burst limits (Lambda 1 000 per 10 s, API Gateway burst) and bandwidth limits (Kinesis 1 MB/s, 2 MB/s reads) are notes only.
- Switching never replaces a provider-only node with its `nearest` component; a "Replace with RDS" quick action would be a small follow-up (the plan already carries the nearest id in its message).
- Azure's NoSQL product is Cosmos DB (generic `database.nosql`), so there is no Azure-only component; Aurora (AWS) and Spanner (GCP) are the provider-only ones. Azure's load balancer is still named "Azure Load Balancer" (L4); Application Gateway is the L7 equivalent.
- **docs:** DATA-MODEL.md should record the provider entry's new fields (`pricing.asOf/region`, `instanceFamilies`, `services`, region `genericId`), the `provider-only` tag and the `setProvider` command in the next architecture session.
- The node "Instance type" field still stores generic ids; the provider's instance name and price appear in its option labels only.
- Tests and e2e ran on a Linux copy of the repo (macOS-native `node_modules`); e2e used a local Playwright config pointing at the sandbox's Chromium (not committed). No new dependencies, so no `pnpm install` needed.
- A `.s12tmp/` folder (the source and change tarballs used to copy the repo) is left at the repo root because the connected folder blocks deletes; it is git-ignored (`.*tmp`) and safe to delete, as are `.s10tmp`/`.s11tmp`.

Next suggested session: S13 — Data and messaging tools (Kafka, Redis, Cassandra, Elasticsearch… as components; give each its `providerNames` and add its prices/limits under `services` in aws.ts / gcp.ts / azure.ts). Small S12 follow-ups: "Replace with nearest equivalent" action, limit-based throttling.

## S13 — Deep components with real behavior — 2026-11-01

Status: done
Changed: src/engine/behaviors/{types.ts, index.ts, cache.ts, queue.ts, configPerf.ts (new), quorum.ts (new), consensus.ts (new), partitionedKv.ts (new), relational.ts (new), replicaReads.ts (new), scatterGather.ts (new), columnar.ts (new), podPacking.ts (new), metricsStore.ts (new), lib/{config.ts, order-stats.ts, zipf.ts, perf-effects.ts, lib.test.ts} (new)}; src/engine/{model/types.ts, model/compile.ts, queueing/node.ts, chaos/timeline.ts, index.ts, README.md, engine.test.ts, deep-components.test.ts (new)}; src/registry/components/{messaging/kafka.ts, messaging/rabbitmq.ts, cache/redis.ts, cache/memcached.ts, database/cassandra.ts, database/kv-store.ts, database/postgres.ts, database/mongodb.ts, database/elasticsearch.ts, database/clickhouse.ts, database/coordination.ts, network/reverse-proxy.ts, network/service-mesh.ts, compute/kubernetes.ts, observability/prometheus.ts} (all new), cache/cache.ts; src/registry/{README.md, registry.test.ts}; src/canvas/Canvas.test.tsx; docs/PROGRESS.md
Public APIs added/changed (all additive, inside `engine` and `registry`; `core` untouched; no saved-format change, no migration):

- `engine`: `Behavior.tune?(node) → NodeTuning` (compile-time, applied in behavior order by new `tuneNode`, exported with `compile`); type `NodeTuning`; `CompiledNode.responseServiceMs?` — what a caller waits for besides Wq when it differs from the work `serviceTimeMs` that sets ρ/capacity (nodeQueueing uses it for `responseMs`; chaos "dependency slow" scales both). New exports: `kthOfN`, `maxOfN`, `replicasFor`, `harmonic`, `zipfHitRate`, `evictionModel`, `EvictionModel`, `PerfEffectSchema`, `perfEffectsOf`, `activeEffects`, `PerfEffect`, `cacheModel`, `cacheCapacityItems`. New behaviors: `configPerf`, `quorum`, `consensus`, `partitionedKv`, `relational`, `replicaReads`, `scatterGather`, `columnar`, `podPacking`, `metricsStore`. `cache` and `queue` extended (below). `EngineOptions.defaultCacheHitRate` is now only the fallback for caches without Zipf inputs.
- `registry`: 15 component entries; a new data convention `.meta({ perfEffect })` on config fields (read by `configPerf`). Generic components went from 14 to 29.

What each component models (hand-computed tests in `engine/deep-components.test.ts`, one or more per component; math in `behaviors/lib/lib.test.ts`, Zipf checked against exact sums over 10^6 keys within 1%):

- **Kafka** (`messaging.kafka`; MSK / Managed Kafka / HDInsight Kafka): partitions, RF (broker write work × RF), acks (all = +2 ms producer wait, 0 = no wait note), min ISR, compression, retention vs disk warning, consumer groups (each consumer node = a group that reads everything; active consumers = min(instances, P); hottest partition must fit one consumer; lag and "s behind"). `messaging.stream` gets the same log semantics because it has `partitions` (its write work is now × RF too).
- **RabbitMQ** (self-hosted): competing consumers (work-queue lag), quorum/classic/stream queues, persistence, publisher confirms as perfEffects.
- **Redis** (ElastiCache / Memorystore Cluster / Azure Managed Redis): cluster shards, replicas (`readPreference` primary ⇒ replicas billed as standbys, no read capacity), maxmemory policies (LRU/LFU/random/volatile-ttl/noeviction), persistence (aof-always × 3 on writes), Zipf hit rate from keyCount × item size vs RAM × shards × usable fraction.
- **Memcached** (self-hosted): nodes = shards of memory, multi-threaded (linear), LRU Zipf hit rate.
- **Cassandra** (self-hosted): N/R/W from consistency levels (capped at cluster size), work R·S_r / N·S_w, wait slowest-of-R / W-th fastest of N, vnodes ⇒ ring imbalance, R + W > N explain, compaction strategy.
- **Key-Value Store (DynamoDB-style)** (`database.kv-store`; DynamoDB / Firestore Datastore mode / Cosmos DB for Table): 3 000 RU / 1 000 WU per partition, ⌈GB/10⌉ splits, eventual/strong/transactional reads, GSIs and transactional writes multiply units, hot keys throttle (reject).
- **PostgreSQL** (RDS / Cloud SQL / Azure Database): primary + read replicas, HA standby, index on/off (seq scan = rows ÷ 5 000 rows/ms), secondary indexes (+30% write each), sync vs async replication, connection pooling.
- **MongoDB** (DocumentDB / Firestore Mongo compat / Cosmos DB for MongoDB): shards, secondaries, readPreference, writeConcern majority (+1.5 ms), readConcern linearizable.
- **Elasticsearch / OpenSearch**: scatter-gather (work P·S, wait S·H_P), replicas multiply indexing, refresh delay, over-sharding / yellow-cluster notes, query type.
- **ClickHouse** (self-hosted): scan work = rows × columns ÷ (50 000 values/ms per vCPU), linear vertical scaling, "too many parts" warning for > 1 insert/s per server.
- **Coordination Service (ZooKeeper / etcd)** (self-hosted): leader + majority commit (S_w × (1 + ⌊n/2⌋-th fastest of n − 1 followers)), linearizable vs local reads, even-ensemble warning; write capacity independent of members.
- **Reverse Proxy (Nginx / Envoy)** (self-hosted): `loadBalancer` routing + TLS termination / upstream keep-alive costs.
- **Service Mesh** (VPC Lattice / Cloud Service Mesh / Istio add-on for AKS): sidecar vs ambient data plane, mTLS, `loadBalancer` routing.
- **Kubernetes Cluster** (EKS / GKE / AKS): replicas = worker nodes; pods per node from CPU/memory requests, c = pods × concurrency per pod; no vertical speedup (bigger nodes fit more pods); Pending warning.
- **Prometheus + Grafana** (AMP / GMP / Azure Monitor managed Prometheus): series → samples/s, storage (also billed via `scale.storageGb`), head memory vs instance RAM (OOM warning); dashboard queries are reads on its edges.

Notes (decisions):

- **Work vs wait.** One service time could not express quorum/acks/scatter-gather (latency ≠ load), hence `responseServiceMs`. Queueing (Wq) still comes from the work; the explain says when they differ.
- **Data over code.** Simple knobs (acks, queue type, persistence, mTLS, query type, compaction, write/read concerns…) are `perfEffect` data on the config field, applied by the generic `configPerf` behavior; only structural models (quorum, consensus, partition budgets, scatter-gather, scans, pod packing, TSDB sizing, Zipf) are code. Behaviors read their documented config keys by name (listed in each behavior header and the registry README).
- **Provider names.** Components with a first-party managed product on all three clouds name it; the rest (RabbitMQ, Memcached, Cassandra, ClickHouse, ZooKeeper/etcd, Nginx/Envoy) are provider-neutral (self-hosted on VMs) because the provider tests require all three clouds or exactly one. Elasticsearch names Elastic Cloud on GCP/Azure (a marketplace service). AWS App Mesh is retired (Sept 2026), so the mesh maps to VPC Lattice.
- The "Kubernetes cluster group" is a component (the canvas `cluster` group kind in `core` is unchanged); its replicas are worker nodes.
- Constants that are approximations are named and documented in the behavior files (5 000 rows/ms scan, +30% per index, 1 ms sync-replica RTT, 50 000 values/ms/vCPU, 4 KB per series, 64 B per cache item, 2 ms acks=all).

Known gaps / follow-ups:

- **Cache TTL is not in the Zipf hit rate** (needs per-key request rates at routing time, i.e. a load-aware second pass); write invalidations neither. `noeviction` is modelled as random replacement + an OOM note.
- No provider `services` entries (prices/limits) for the new components yet: on AWS/GCP/Azure they are priced with the component price × the provider multiplier (DynamoDB-style KV uses the board's $/million requests). MSK, ElastiCache, Keyspaces, OpenSearch prices and limits are a small follow-up in aws.ts / gcp.ts / azure.ts.
- Kafka: partitions are not instances (brokers = replicas); per-partition broker throughput limits, consumer rebalances and exactly-once are not modelled. RabbitMQ prefetch / exchange type are explain-only.
- Cassandra/quorum: node failures do not yet change R/W availability in the chaos timeline (explain says how many failures each tolerates). Elasticsearch replicas > nodes is a note, not a placement error.
- Kubernetes: HPA/cluster-autoscaler delays use the generic autoscale policy; control-plane fee ($0.10/h) not in cost.
- ENGINE.md still lists `replicatedStore`/`shardedStore` (used by `database.nosql`, not implemented); the new behaviors and the `tune` hook should be recorded in ENGINE.md / DATA-MODEL.md (`perfEffect` meta) in the next architecture session.
- **Build warning:** the app's main chunk is now ~1.53 MB (registry docs + behaviors, +72 KB), just over the 1.5 MB `chunkSizeWarningLimit` in vite.config.ts; the build succeeds. Next: code-split the app chunk (lazy-load panels or registry docs) or raise the limit deliberately.
- **Vitest module cache:** after adding a new behavior file, vitest kept the old `import.meta.glob` expansion of `behaviors/index.ts` until `node_modules/.vitest-cache` was deleted (noted in engine README).
- Tests and the build ran on a Linux copy of the repo (macOS-native `node_modules`); e2e was not run this session (no UI changes). A `.s13tmp/` folder (source tarball) is left at the repo root because deletes are blocked; it is git-ignored and safe to delete, as are `.s10tmp`–`.s12tmp`.

Tests: 87 added (582 total), all passing; `pnpm build` (one chunk-size warning, above), `pnpm lint`, `tsc -b` green.

Next suggested session: S14 — Protocol catalog and edge inspector (several new components already reference protocol ids with no entry yet: `kafka-wire`, `amqp`, `resp`, `memcache`, `cql`, `mongodb-wire`, `postgres-wire`, `http3`). Small S13 follow-ups: provider prices/limits for the new components, TTL-aware hit rate.

---

## S14 — Protocols on every edge — 2026-11-01

Status: done
Changed: eslint.config.js + docs/ARCHITECTURE.md (dependency table); src/core/schemas/{registry,graph,result}.ts, src/core/README.md; src/registry/protocols/{tcp,tls13,http1,http2,grpc,websocket}.ts + 27 new entries (http3, graphql, sse, dns, smtp, mqtt, amqp, kafka-wire, resp, memcache, postgres-wire, mysql-wire, mongodb-wire, cql, tls12, mtls, json, protobuf, avro, udp, quic, ipv4, ipv6, icmp, anycast, ethernet, fibre), src/registry/{protocol-tools.ts (new), protocols.test.ts (new), index.ts, registry.test.ts, README.md}, src/registry/components/{clients/client.ts, compute/app-server.ts, compute/kubernetes.ts, compute/serverless-function.ts} (port protocols only); src/network/{stack.ts, cost.ts, inspect.ts, network.test.ts} (new), {index.ts, README.md}; src/engine/{simulate.ts, README.md, protocols.test.ts (new)}, src/engine/model/{protocol.ts (new), compile.ts, route.ts, types.ts}, src/engine/geo/distance.ts, src/engine/chaos/{timeline.ts, events.ts}; src/store/{connections.ts, commands.ts, index.ts, README.md, board-store.test.ts, inspector-commands.test.ts}; src/inspector/{Inspector.tsx, panels/EdgePanel.tsx, panels/EdgeNetwork.tsx (new), edge-network.test.tsx (new), README.md}; e2e/protocols.spec.ts (new); docs/PROGRESS.md

**Architecture change (approved by the user at the start of the session):** `engine` and `inspector` may now import `network` (ARCHITECTURE.md module table + `MODULE_DEPENDENCIES`). Everything else is additive; nothing removed or renamed; no saved-format change, no migration (all new fields optional).

Public APIs added/changed:

- `core`: `ProtocolDefinitionSchema` optional `resumedHandshakeRtts`, `unitBytes`, `pattern`, `ports { plain?, secure? }`, `handshakeSequence`, `loss { recoveryRtts, minRecoveryMs, holBlocking }`, `implicit`, `conceptual`, `payloadSizeFactor`, `suggestedStacks [{ from, to, stack, why }]`; `HandshakeMessageSchema`, `ProtocolLossSchema`, `ProtocolSuggestionSchema`, `HOL_BLOCKING_SCOPES`, `PROTOCOL_PATTERNS`, `HANDSHAKE_SENDERS`. `EdgeConfig.newConnectionShare?` (ratio; default 0 = warm). `EdgeMetrics.rttMs?`, `coldLatencyMs?`, `overheadBytes?`; `handshakeMs` is now filled (cold handshake time, was always 0).
- `registry`: `suggestedStacks(registry, fromDef, toDef)`, `matchScore`, type `StackSuggestion`.
- `network` (new): `resolveStack`, `activeLayers`, `stackLabel`, `connectionCost(stack, rtt, warm)`, `requestLatency`, `perRequestOverhead(stack, payload)`, `lossDelay`, `osiView`, `handshakeSequence`, `stackPorts`, `isEncrypted`, `encryptionStatus`, `stackWarnings`, constants + types (see src/network/README.md). Note: functions take a `ResolvedStack` (from `resolveStack(registry, ids)`), not raw ids.
- `engine`: `CompiledEdge.stack`; `NetHop.rttMs?`; `TimelineInput.edgeRttMs?`. `simulate`/`runSimulation` signatures unchanged.
- `store`: `suggestedEdgeStack`, `edgeStackSuggestion`, type `EdgeStackSuggestion`; `connect` now uses a registry suggestion when one fits (behaviour change for client → CDN, compute → Kafka/stream, anything → DNS).
- `inspector`: no export changes (EdgePanel gets a `scenario` prop internally).
  Registry entries added: 27 protocols (33 total). Component ports: `client.app` out + `http3`; app server / serverless / Kubernetes out + `mysql-wire`, `memcache`, `kafka-wire`, `amqp`, `cql`, `mongodb-wire`, `dns`.
  Tests: 89 added (671 total), all passing; `pnpm build` (the pre-existing chunk-size warning, main chunk now 1.58 MB), `pnpm lint`, `prettier --check src e2e docs` green. e2e: 11/11 pass (new `protocols.spec.ts`).

Done-when check — **switching an edge from HTTP/1.1 to HTTP/2 to HTTP/3 changes cold-request latency by the expected RTTs:**

- Unit (`engine/protocols.test.ts`): client (North America) → server in us-east, RTT 38.79 ms. Cold request = (handshake RTTs + 1) × RTT: HTTP/1.1 over TLS 1.3 = 3 RTT = 116.4 ms; HTTP/2 = 3 RTT (no change: ALPN negotiates it inside the TLS handshake); HTTP/3 over QUIC = 2 RTT = 77.6 ms (−1 RTT); HTTP/1.1 over TLS 1.2 = 4 RTT. Warm steady state stays 1 RTT for all; `newConnectionShare` 0.5 on HTTP/2 makes the edge 2 RTT and raises the flow p50 by exactly one RTT.
- Packet loss (2 %, 11 kB): TCP +29.85 ms (8 segments, RTO 200 ms), QUIC +7.98 ms (10 packets, 9/8 × 38.8 ms).
- e2e (production build, real worker): client → reverse proxy in us-east; the edge's Network tab reads New connection 116 ms / Warm 38.8 ms for HTTP/1.1, the same for HTTP/2, and 77.6 ms for HTTP/3 (UDP 443).

Notes (decisions):

- **Handshake model:** layers add `handshakeRtts` (TCP 1, TLS 1.3 1 / resumed 0, TLS 1.2 2 / 1, QUIC 1 incl. TLS / resumed 0, WebSocket 1, MQTT 1, RESP 1 (AUTH), Kafka 2, CQL 2, MySQL 2, MongoDB 2, PostgreSQL 3 (startup + SCRAM), AMQP 4, SMTP 2). Steady-state latency assumes warm connections unless `newConnectionShare` is set, so every pre-S14 number is unchanged; the cold cost is reported per edge.
- **Stacks without a transport** (saved before S14, e.g. `['postgres-wire']`) are treated as running on TCP (`assumed`); the inspector says so. With no wire protocols registered before, such stacks were the default; new connections now get real stacks (`tcp › tls13 › postgres-wire`).
- **IP / link layers** are `implicit` registry entries shown in the OSI view, never placed in `protocolStack` (adding `ip` under TCP would have invalidated every saved stack). TCP/UDP header bytes already include IPv4.
- **Suggestions are data** on protocol entries (`suggestedStacks`): HTTP/3 for `category:clients` → `network.cdn`; Kafka wire over plain TCP for `category:compute` → Kafka / event stream (per the task; the inspector notes it is unencrypted); UDP for anything → DNS.
- **Warnings** (network `stackWarnings`): plaintext over the internet (an end is a client component), plaintext inside (info), TLS 1.2, HTTP/1.1 head-of-line, multiplexing over TCP (warning when the scenario has packet loss on the edge), ≥ 3-RTT handshakes with > 10 % new connections, unknown/assumed/invalid layers, unreliable UDP.

Known gaps / follow-ups:

- **docs:** NETWORK-SECURITY.md / DATA-MODEL.md / ENGINE.md should record the new protocol fields, `newConnectionShare`, the edge metrics and the engine → network dependency in the next architecture session. engine, registry and inspector READMEs are 33–36 lines (they were already over 30).
- Not in latency: head-of-line blocking (warned only), TCP slow start for large responses, bandwidth/serialisation time, DNS lookup time, TLS `SSLRequest` extra RTT for classic PostgreSQL. `bytesPerSec` and egress cost stay payload-only (header bytes are shown separately).
- Cold latency is per edge; there is no end-to-end "first request" figure per flow yet — S15's request trace is the natural place (`handshakeSequence` gives the steps).
- "Crosses the internet" in the inspector = one end is a client component; zones/security groups come with S16.
- Encodings (JSON/Protobuf/Avro) are catalog entries only; edges cannot carry them yet (`perRequestOverhead` already applies `payloadSizeFactor` if a stack ever includes one).
- Tests, build and e2e ran on a Linux copy of the repo (macOS-native `node_modules`); e2e used a local Playwright config pointing at the sandbox's Chromium (not committed). No new dependencies, so no `pnpm install` needed.
- A `.s14tmp/` folder (source and change tarballs) is left at the repo root because deletes are blocked; it is git-ignored and safe to delete, as are `.s10tmp`–`.s13tmp`.

Next suggested session: S15 — Request trace view (animate DNS → TCP → TLS → HTTP per hop using `handshakeSequence` and edge `rttMs`; add a per-flow cold first-request latency).

---

## S15 — Animate one request end to end — 2026-11-01

Status: done
Changed: src/engine/trace/{trace.ts, trace.test.ts} (new), src/engine/{index.ts, client.ts, worker-api.ts, README.md}; src/canvas/trace/{trace-store.ts, context.ts, colors.ts, sequence.ts, TracePanel.tsx, trace.test.tsx} (new), src/canvas/{index.ts, CanvasProvider.tsx, BoardCanvas.tsx, edges/ProtocolEdge.tsx, nodes/ComponentNode.tsx, README.md}; src/app/trace/{runner.ts, runner.test.ts, useTraceRunner.ts} (new), src/app/{layout/AppShell.tsx, index.css, README.md}; src/network/README.md (one line); e2e/trace.spec.ts (new); docs/PROGRESS.md
Public APIs added (all additive; nothing removed or renamed; `core`, `store`, `network` and `registry` code untouched; no saved-format change, no migration):

- `engine`: `traceRequest(board, flowId | undefined, userRegionId | undefined, { warm?, cache?, registry?, engine? }) → RequestTrace`, `runTrace` (same, in the worker; in-thread without Workers), `traceRegions`, `TRACE_CATEGORIES`, `TRACE_CATEGORY_LABEL`, `TRACE_DNS_ID`, types `RequestTrace`, `TraceStep`, `TraceStepKind`, `TraceCategory`, `TraceParticipant`, `TraceDecision`, `TraceOptions`. `WorkerApi.trace`.
- `canvas`: `TracePanel`, `createTraceStore`, `currentTraceStep`, `DEFAULT_TRACE_REQUEST`, `useTraceStore`, `useTraceStoreApi`, `traceColor`, `TRACE_COLOR_ORDER`, `sequenceLayout`, `breakdownShares`, `elapsedAt`, `tracedEdgeIds`, `PACKET_ANIMATION_MS`, `STEP_INTERVAL_MS`, types `TraceState`, `TraceStore`, `TraceStatus`, `TraceView`, `TraceViewStep`, `TraceViewSegment`, `TraceRequestSpec`, `TraceWarmth`. `CanvasProvider` takes an optional `traceStore` prop (creates its own otherwise).
- `app`: internal `trace/` runner (`startTraceRunner`, `toTraceView`, `TRACE_DEBOUNCE_MS`, `useTraceRunner`).
  Tests: 18 added (689 total), all passing; `pnpm build` (only the pre-existing chunk-size warning), `pnpm lint`, `prettier --check src e2e docs` green. e2e: 12/12 pass (new `trace.spec.ts`).

Done-when — **F10 trace acceptance ("a trace animates DNS → TCP → TLS → HTTP for one request")**, `e2e/trace.spec.ts` (production build, real worker): client → app server in us-east, North America users, "Trace request" (cold by default). The sequence lists DNS query/answer, TCP SYN / SYN-ACK / ACK, TLS 1.3 ClientHello / ServerHello … Finished / Finished, then the HTTP/2 read request, queue, service and response, in that order. Stepping shows no packet for DNS (no edge), then a `tcp` packet travelling forward on the client → server edge, the SYN-ACK travelling back, a `tls` packet with SNI/ALPN in the headers, the request with "Port 443"; the packet's position changes during the animation; Play runs to "Step n / n". Where time goes: DNS 15 ms, TCP ≈ 1 RTT (35–42 ms), TLS ≈ 1 RTT; switching to Warm removes DNS/TCP/TLS rows and the total drops by 15 ms + 2 RTT (±1.5 ms).
Unit (`engine/trace/trace.test.ts`, hand-computed, RTT 38.795 ms): warm = request RTT/2 + Wq 0.5 + S 2 + response RTT/2, equal to the simulation's RTT + node mean (p50 / ln 2); cold adds DNS 15 + TCP 1 RTT + TLS 1 RTT (ACK and Finished cost 0: same flight); HTTP/3 cold = QUIC 1 RTT; resumed = TCP only; India users (no users on the board) pay 218.17 ms; cache-aside miss/hit paths; LB pick listed; async calls flagged and off the critical path; explicit write flow; empty board; Σ breakdown = total; deterministic.

Notes (decisions):

- **Where the trace lives.** Trace generation needs routing, geo and queueing, so it is an engine function over the same routed expression tree as `simulate` (re-routed for the one user region, so any registry region works). It reuses `evaluate` for steady-state Wq/S, and the network module's `handshakeSequence`, `perRequestOverhead`, `stackPorts`, `stackLabel`.
- **One branch.** Cache hit/miss follows the `cache` option (miss by default, so the whole path shows); other choices (LB targets, regions, several clients) take the most likely option, first on ties; each is listed under the sequence ("Cache miss (20% of reads, hit rate 80%)", `"lb" → "a1" (50%…)`).
- **Timing model.** Means only. A message one way = RTT/2; a protocol layer's handshake costs exactly its `handshakeRtts` × RTT (messages beyond 2 × RTTs ride in the same flight at 0 ms), so cold − warm per hop = `connectionCost`. Cold = new connections on every hop (a note says pools normally keep internal hops warm; inside one region RTT ≈ 0 anyway) + one DNS lookup by the client = one last-mile RTT (answer assumed cached at the ISP resolver). Resumed = `resumedHandshakeRtts`, DNS cached. Node time = Wq for the op + response service time (S13 quorum/acks waits); data stores and caches count as "DB / cache". Async calls are listed (dashed arrows) but do not delay the caller; a queue's enqueue ack is waited for.
- **UI state lives in canvas** (a canvas-owned zustand store provided by `CanvasProvider`), not `store`, so no other module's API changed; the app owns the runner (engine → store), like the simulation runner. The canvas view types mirror `RequestTrace` structurally (canvas may not import engine); `toTraceView` adds labelled breakdown segments, so TypeScript catches drift.
- **Animation:** SMIL `animateMotion` on the edge's own bezier path (`begin="indefinite"` + `beginElement()` on mount, since a SMIL animation added to a running SVG with begin 0 would already be finished), 900 ms per packet, 1.2 s per step while playing; reversed key points for server → client messages. Node-local steps ring the node. Category colours: the reference categorical palette (validated, fixed order, dark steps via CSS variables); every coloured mark has a text label / legend row with values.

Known gaps / follow-ups:

- **ARCHITECTURE.md names a `trace-ui` owning module for F10;** the UI lives in `canvas/trace/` + `app/trace/` instead (no module-table change). An architecture session may split it out, and should record `traceRequest` in ENGINE.md / NETWORK-SECURITY.md.
- Not in the trace: retries/timeouts/breakers and errors (a note flags overloaded nodes), packet loss, TCP slow start / serialisation of large responses, DNS resolver misses (root → TLD → authoritative), the classic PostgreSQL `SSLRequest` RTT, chaos-timeline ticks (steady state only), percentiles (means only). HTTP/2's SETTINGS exchange (0 RTT) is not listed because `handshakeSequence` skips 0-RTT layers.
- React Flow draws no edges in jsdom, so the packet itself is covered only by e2e (unit tests cover the store, panel and node markers).
- The panel (w-96) narrows the canvas while open; a resizable/dockable panel would help. The canvas toolbar wraps on narrow screens.
- Tests, build and e2e ran on a Linux copy of the repo (macOS-native `node_modules`); e2e used a local Playwright config pointing at the sandbox's Chromium (not committed). No new dependencies.
- A `.s15tmp/` folder (source tarball) is left at the repo root because deletes are blocked; git-ignored and safe to delete, as are `.s10tmp`–`.s14tmp`.

Next suggested session: S16 — Security layer (zones, controls, threat checks); the trace can then show which hops cross a zone boundary and where TLS terminates.

---

## S16 — Zones, controls, threats — 2026-11-01

Status: done
Changed: src/core/schemas/{graph.ts, scenario.ts, schemas.test.ts, security-zone.test.ts (new)}; src/registry/{security-tools.ts (new), schemas.ts, index.ts, README.md, registry.test.ts}, src/registry/components/security/{waf, ddos-shield, secrets-manager, kms, iam, bastion, auth-server}.ts (new), src/registry/components/network/{api-gateway.ts, service-mesh.ts} (control tags only), src/registry/rules/{db-internet-reachable, plaintext-edge, public-api-rate-limit, single-region-data, secrets-in-config, missing-service-auth, open-admin-ports, security-group-blocks}.ts (new); src/security/{index.ts, README.md, review.ts, overlay.ts, attacks.ts, security.test.ts} (new except index/README); src/engine/chaos/{attacks.ts, attacks.test.ts} (new), {timeline.ts, events.ts}, src/engine/README.md; src/store/{commands.ts (internal fix), batch-new-group.test.ts (new)}; src/canvas/security/{security-store.ts, context.ts, SecurityPanel.tsx, security.test.tsx} (new), src/canvas/{index.ts, CanvasProvider.tsx, BoardCanvas.tsx, to-flow.ts, nodes/ComponentNode.tsx, nodes/GroupNode.tsx, edges/ProtocolEdge.tsx, README.md}; src/app/security/{runner.ts, useSecurityRunner.ts, runner.test.ts} (new), src/app/{layout/AppShell.tsx, README.md}; src/inspector/panels/GroupPanel.tsx (zone field label/options); src/metrics-ui/{chaos.ts, FailuresPanel.tsx} (attack kinds in the event editor); e2e/security.spec.ts (new); docs/PROGRESS.md

**Public API changes — all additive and optional, no saved-format change, no migration** (flagging them because CLAUDE.md asks; same pattern as the S11/S14 core additions):

- `core`: `SECURITY_ZONES`, `SecurityZoneSchema`/`SecurityZone`; `SecurityGroupSettingsSchema`/`SecurityGroupSettings` (= `Group.security`, now with optional `zone`); four new `ChaosEvent` kinds `ddosAttack { multiplier }`, `credentialStuffing { rps }`, `mitm { edgeId? }`, `dataExfiltration { nodeId? }` (`CHAOS_EVENT_KINDS` 11 → 15).
- `registry`: `RuleDefinition.fix?: (ctx, finding) → FixPlan | undefined`; `RuleContext.protocols?`; types `FixPlan`, `FixStep` (setGroupSecurity, createGroup, setEdgeStack, insertOnEdge, addNode), `RuleFix`; the security-tools exports (zones, exposure, encryption, ports, security-group evaluation, `controlsOf`, labels — see registry README).
- `security` (new module content): `reviewSecurity`, `securityFix`, `securityOverlay`, `ATTACKS`, `securityRules`, `ruleContext`, `findingKey`, `SEVERITY_RANK` + re-exported zone model.
- `canvas`: `SecurityPanel`, `createSecurityStore`, `useSecurityStore(Api)`, `severityCounts`, `SEVERITY_ORDER`, `EXPOSURE_STYLE`, `ENCRYPTION_STROKE`, view types; `CanvasProvider` takes an optional `securityStore`. `GroupNodeData.zone?`.
- `engine`: no export changes (attacks are internal to the timeline; findings use `engine.chaos`).
- `store`: no API change. Internal fix: `updateGroup` / `updateNode` scaling / `updateScenario` used immer `current()` on objects added earlier in the same `batch`, which throws; they now copy non-drafts directly (needed for "create group + set its zone" as one undo step; regression test added).

Tests: 57 added (746 total), all passing; `tsc -b`, `pnpm lint`, `prettier --check src docs e2e` green; `pnpm build` green with the pre-existing chunk-size warning. e2e: 13/13 pass (new `security.spec.ts`).

Done-when — **a DB placed in a public zone raises a critical finding with a one-click fix:**

- e2e (`security.spec.ts`, production build): app server + PostgreSQL; DB grouped into a subnet, Security switch on, "Public" on → the group shows "Public zone"; toolbar "Security" shows a red count, the review lists one critical "… is in a public zone", the DB has `data-exposure="exposed"` / "Internet-facing"; "Fix: Make … a private data zone" → status "Applied", the critical finding disappears, the DB becomes "internal", the group badge reads "Data zone"; Undo brings the finding back (one step).
- Unit (`security/security.test.ts`): data-only public subnet → plan `setGroupSecurity { public: false, zone: 'data' }` dropping 0.0.0.0/0 rules; a subnet shared with an app server → `createGroup` "Data subnet (private)" (sibling under the same VPC) moving the DB in; DMZ → error; a client wired straight to a cache → critical (no auto-fix). `app/security/runner.test.ts` runs the same through the board + security stores.

Notes (decisions):

- **Zone semantics.** `Group.security.zone` (optional) is the trust zone; without it `public: true` ⇒ public, else private; groups without `security` inherit the nearest ancestor's zone; clients are "internet". Exposure: public zone or a direct client edge ⇒ internet-facing; dmz; private/data ⇒ internal; no zone ⇒ "No zone" (assumed internal, never flagged on its own, so pre-S16 boards stay quiet).
- **Security groups on crossing edges.** For each edge whose ends are in different zones, the target's nearest zoned group's ingress rules are evaluated on the edge's transport (UDP for udp/quic stacks) and server port (top-most protocol with `ports`, secure port when the stack is encrypted): deny rules win, then allow; rules present but none match ⇒ default deny (rule `security-group-blocks`, fix adds an allow from the caller's group); no ingress rules ⇒ "not checked" (not treated as blocked). Peers: `internet` (internet/public sources), `0.0.0.0/0`/`::/0`, a group id (any ancestor of the source), other CIDRs read as "inside the network".
- **Where the zone model lives.** Rule entries (registry) and the engine's attacks need it and may not import `security`, so the pure helpers are `registry/security-tools.ts` and `security` re-exports them as its public zone model, adding review, fixes and the overlay. No module-dependency change.
- **Controls are data**: `control:<id>` tags (waf, ddos-protection, rate-limit, secrets, kms, iam, bastion, vpn, auth, mtls). The 7 new components carry them; the API gateway got `rate-limit` + `auth`, the service mesh `mtls` (ignored when its `mtls` config is `off`). Config refinements read by name: WAF `mode: 'count'` blocks nothing, IAM `leastPrivilege: false` stops nothing, auth server `mfa: 'required'` stops takeovers.
- **Rules (8, `category: 'security'`)**, each with severity, explanation (`message` + docs why/howToFix), fix text and, where safe, a `FixPlan`: db-internet-reachable (critical / error; fix), plaintext-edge (error over the internet, warning across zones; fix: insert TLS 1.3), no-rate-limit-public-api (warning; fix: insert a WAF on the client edge), single-region-data (warning; only on boards with region groups), secrets-in-config (error for secret-looking config strings; info "no secrets manager" with an add fix), missing-service-auth (warning; fix: mTLS), open-admin-ports (critical; fix: scope to the bastion's group or remove), security-group-blocks (warning; fix: allow from the caller's group).
- **Fixes as data**, applied by the app as one `batch` (one undo step, labelled with the plan). New groups are created empty with an explicit parent then nodes are moved in (beside the old group's contents), so the store's "common parent" default never nests a data subnet inside the public one.
- **Attacks** (engine `chaos/attacks.ts`, constants named there): controls on the request path (nodes reachable from a client) block B = 1 − Π(1 − bᵢ). DDoS ×m ⇒ traffic × (1 + (m − 1)(1 − B)) with shield 99 %, WAF 90 %, rate limit 80 %; credential stuffing R/s ⇒ +R(1 − B)/baseline on every flow (WAF 90 %, rate limit 70 %), takeovers = 0.1 % of attempts through × duration unless MFA is required; MITM: +20 ms relay on plaintext edges (named edge or every plaintext edge), none on TLS; exfiltration: target data stores 2× slower (bulk reads take half the capacity) unless least-privilege IAM is on the board, plus ≈ GB copied. Each attack adds a finding saying what got through and which control would stop it. Event editor: four "Attack: …" kinds.
- **Overlay**: toolbar "Security" toggles both the overlay and the review panel; nodes get an exposure border + text badge (it replaces the utilisation strip while on), edges are coloured by encryption (plaintext dashed red) with a text label, blocked crossings say "blocked", the tooltip shows the crossing's security-group verdict. Meaning is always in text too.

Known gaps / follow-ups:

- **docs:** DATA-MODEL.md / NETWORK-SECURITY.md / ENGINE.md should record `Group.security.zone`, the attack event kinds, `control:` tags, `RuleDefinition.fix` / `FixPlan` and `registry/security-tools.ts` in the next architecture session. ARCHITECTURE lists `security` as owning the zone model; the helpers physically live in the registry (re-exported).
- Security findings are shown in the Security panel only; S19's evaluator should merge them (it can call `reviewSecurity`) into `SimResult.findings` / scoring. Rules only see the graph (no `result`).
- Not modelled: egress rules, NACLs, NAT/route tables (a "public zone" is the route), CIDR matching (non-internet CIDRs match every internal source), per-port allow lists for `edgePort` when a stack has no registry ports, IPv6 specifics. TLS termination at proxies (edge after a TLS-terminating LB is judged by its own stack only). The trace view does not yet mark zone crossings or where TLS terminates (S15 follow-up).
- Attacks: credential stuffing loads every flow (no dedicated login flow); DDoS uses one multiplier for all flows (not per entry point); MITM ignores certificate-validation misconfiguration; exfiltration egress cost not billed. Learn panels show `ATTACKS` data nowhere yet (Learn mode, S18).
- `missing-service-auth` treats any compute→compute sync edge as service-to-service; `secrets-in-config` "no secrets manager" info appears on most boards with a DB (kept as info).
- Security components have approximate base fees (Shield Advanced $3,000/month, WAF ~$10/month, KMS $1/key, secrets ~$2/month); request fees not modelled; no provider `services` entries yet.
- Tests and build ran on a Linux copy of the repo (macOS-native `node_modules`); e2e ran in a separate Linux sandbox with a local Playwright config pointing at its Chromium (not committed). No new dependencies.
- A `.s16tmp/` folder (staging copies and a source tarball) is left at the repo root because deletes are blocked; it is git-ignored and safe to delete, as are `.s10tmp`–`.s15tmp`.

Next suggested session: S17 — Problem library (problems can now ship security expectations: rubric rule ids such as `rule.db-internet-reachable`). Small S16 follow-ups: trace marks zone crossings / TLS termination; S19 merges `reviewSecurity` into findings.

---

## S17 — Practice problems — 2026-11-01

Status: done
Changed: src/registry/problems/{kit.ts, problems.test.ts} (new), src/registry/problems/{rate-limiter, url-shortener, pastebin, notification-service, chat, news-feed, instagram, youtube, uber, payment-system}/index.ts (new), src/registry/{registry.test.ts (registry size 83 → 93), README.md}; src/problems/{library.ts, Dialog.tsx, ProblemDetails.tsx, ProblemBrowser.tsx, ProblemBrief.tsx, useActiveProblem.ts, library.test.ts, ProblemBrowser.test.tsx} (new), src/problems/{index.ts, README.md}; src/app/problems/references.test.ts (new), src/app/layout/AppShell.tsx (top-bar buttons); e2e/problems.spec.ts (new); docs/PROGRESS.md

**Public APIs — additive only; no other module's API changed, no saved-format change, no migration** (boards already had `mode` and `problemId`; problems are created through the existing `workspaceStore.importBoards`, references loaded with the existing `batch` / `replaceGraph` / `updateScenario` commands):

- `problems` (new content): see src/problems/README.md — `listProblems`, `findProblem`, `filterProblems`, `matchesFilter`, `problemFacets`, `companyStyles`, `topicTags`, `companyLabel`, `LEVEL_LABELS`, format helpers, `presetPeakRps`, `rubricLines`, `modeOptions`, `START_LABELS`, `hintsAllowed`, `blankScenario`, `problemBoard`, `startProblem`, `referenceCommand`, `loadReferenceSolution`; UI `ProblemsButton`, `ProblemBriefButton`, `ProblemBrowser`, `ProblemBrief`, `ProblemDetails`, `useActiveProblem`; types `Problem`, `ProblemFilter`, `ProblemFacets`, `ModeId`, `ModeOption`, `StartFrom`, `StartOptions`, `ProblemBoardPlan`, `ProblemNotice`.
- `registry`: 10 problem entries; `problems/kit.ts` authoring helpers (internal to the registry folder, not exported from index.ts).

Tests: 96 added (842 total), all passing; `tsc -b`, `pnpm lint`, prettier green; `pnpm build` green with the pre-existing chunk-size warning. e2e: 14/14 pass (new `problems.spec.ts`).

Done-when — **F3 ("10 problems ship; each has requirements, scale numbers, hints and at least one reference design that loads onto a board")**:

- `app/problems/references.test.ts`, per problem: requirements, scale, hints present; "Start problem" with the reference creates a board that passes `BoardSchema` with `problemId`; every reference edge passes `checkConnection` + `checkProtocolStack`; simulating the preset gives every node utilisation < 0.85, flow error < 0.1 %, and **every rubric SLO holds**; the rubric's review rules (security rules) report nothing on the reference.
- `registry/problems/problems.test.ts`: the 10 ids, levels 1–5, component/instance-type/config validity (configs parsed with each component's schema — caught 4 real typos), flow paths visit reference nodes, shares sum to 1, rubric rule/flow ids resolve.
- e2e (production build): Problems → company "Meta" + level 4 → Instagram → Guided → new board "Instagram · Guided", mode `guided`, empty canvas; Brief → first hint → Load reference → 11 nodes incl. "Feed cache (Redis)"; Undo clears it in one step; Uber in Interview → hints hidden.

Reference results on the presets (peak, generic provider, us-east): rate limiter 6k rps p99 166 ms; URL shortener 30.6k rps p99 156 ms; pastebin 6.8k rps read p99 232 ms; notifications 12.8k rps send p99 201 ms; chat 90k rps send p99 199 ms; news feed 200k rps timeline p99 144 ms; Instagram 780k rps feed p99 158 ms; YouTube 666k rps segments p99 167 ms; Uber 338k rps request p99 187 ms; payments 10.5k rps status p99 140 ms. SLO targets were set from these with margin, and requirement texts quote the same numbers.

Notes (decisions):

- **Company style = `company:<id>` tags** (the core `ProblemDefinition` is strict and has no such field; tags keep it data-only). Topic filter excludes them; labels in `COMPANY_NAMES` (fallback: capitalised id).
- **Modes offered when starting:** Guided, Interview, Sandbox, Debug, Chaos (Learn is for lessons). Starts: blank (default for Guided/Interview/Sandbox), reference (default for Chaos), debug variant (Debug only). Interview is blank-only and hides hints + reference in the brief. Debug is disabled with a reason because no problem ships `debugVariants` yet. The mode is only stored on the board; mode controllers are S18.
- **Blank start keeps the scenario but clears flow paths** (`blankScenario`): a board must not reference nodes it lacks (`BoardSchema` refinement), and an empty path makes the engine follow the user's graph from the clients. Consequence: on a blank board every flow is routed as reads until the user sets paths. Node/edge/group-targeted chaos events would be dropped (presets have none).
- **New boards are `generic`** (references use generic component and region ids); the provider switcher maps them. Boards go into the active project; names are made unique ("Rate limiter · Guided 2").
- **Reference flows use explicit paths** (realistic write paths, async after queues/streams); a path hop with no edge between consecutive nodes (e.g. Redis → backend API) adds network latency by place but has no edge metrics. Cache steps that continue past their backing store are `cacheable: false` (a hit would end the path).
- Rubric rule ids can only be the 8 S16 security rules (the only registry rules); engine findings (SPOF etc.) are not registry rules yet.

Known gaps / follow-ups:

- **No `debugVariants`** — S18 Debug mode needs broken graphs (e.g. remove the URL cache, single DB without replicas, plaintext DB edge) with `fixedWhenRulesPass`.
- **No scoring yet:** the rubric is shown ("How it is judged") and checked in tests; S19's evaluator should score boards with the same SLO lookup used in `references.test.ts` (consider moving `sloValue` there) and `reviewSecurity`.
- Every reference is single-region us-east except payments (us-west standby); `rule.single-region-data` warns on the others (not in their rubrics). Instagram/YouTube monthly cost is $15M / $43M, almost all CDN/internet egress at 150 kB / 500 kB per response — honest at that scale but the payload is one value per scenario, so small API responses are over-counted. Per-flow payloads would fix it.
- `messaging.kafka` cannot feed `compute.app-server` (no shared consumer protocol), so references use the generic event stream (`messaging.stream`, labelled "Kafka"). Postgres has no out port, so the payments standby is written by the reconciliation consumers rather than a DB → DB replication edge.
- Progress per problem (scores, attempts, time — MODES.md) is not stored yet. DATA-MODEL.md could mention `company:` tags.
- Tests, build and e2e ran on a Linux copy (macOS-native `node_modules`); e2e used a local Playwright config pointing at the sandbox's Chromium (not committed). No new dependencies. A `.s17tmp/` folder (source tarball) is left at the repo root because deletes are blocked; git-ignored and safe to delete, as are `.s10tmp`–`.s16tmp`.

Next suggested session: S18 — Modes (ModeController per mode; Guided steps and Interview timer driven by the problem entry; add `debugVariants` to a few problems for Debug mode).

---

## S18 — Sandbox, Guided, Interview, Debug, Chaos, Learn — 2026-11-01

Status: done
Changed: src/modes/{types, define, registry, mode-store, runner, board-actions, evaluate, guided, interview, debug, chaos, learn, progress, test-utils}.ts (new), src/modes/controllers/{sandbox, guided, interview, debug, chaos, learn}.ts (new), src/modes/ui/{context.ts, ModesProvider, ModeSwitcher, ModePanel, GuidedPanel, InterviewPanel, DebugPanel, ChaosPanel, LearnPanel, MiniBoard, ProblemPicker, ProgressPage, Checks, Dialog}.tsx + styles.ts (new), src/modes/{evaluate, guided, interview, debug, chaos-learn, progress, runner}.test.ts + ui.test.tsx (new), src/modes/{index.ts, README.md}; src/registry/lessons/{consistent-hashing, cap-theorem, tls-handshake, kafka-partitions, cache-aside}.ts + lessons.test.ts (new), src/registry/problems/kit.ts (`broken()` / `BrokenGraph`), src/registry/problems/{url-shortener, pastebin, rate-limiter, chat, payment-system}/index.ts (`debugVariants`), src/registry/problems/problems.test.ts, src/registry/{registry.test.ts (size 93 → 98), README.md}; src/problems/{library.test.ts, ProblemBrowser.test.tsx} (assumed no variants shipped); src/app/layout/AppShell.tsx; e2e/modes.spec.ts (new), e2e/problems.spec.ts (`board-mode` is now a select: `toHaveValue`); docs/PROGRESS.md

**Public APIs — additive only. No other module's API changed, no saved-format change, no migration** (`Board.mode` / `Board.problemId` already existed; the modes module sets them with the workspace store's own `setState` and edits designs with existing commands — `replaceGraph`, `updateScenario`, `batch`, `updateEdge`).

- `modes` (new content): see src/modes/README.md — `defineMode`, `ModeController`, `ModeContext`, `modes` registry (controllers auto-discovered from `controllers/*.ts`), `createModeStore`, `startModeRunner`, board actions (`setBoardMode`, `setBoardProblem`, `attachProblem`, `fitScenario`, `loadDebugCase`, `loadLessonBoard`), judging helpers (`sloValue`, `checkSlo`, `judgeRubric`, `costShare`, `runRules`, …), per-mode logic (`GUIDED_STEPS`/`guidedSteps`, `INTERVIEW_PROMPTS`/`buildScorecard`, `debugCases`/`debugStatus`/`debugHints`, `CHAOS_PRESETS`/`chaosVerdict`, `listLessons`/`gradeQuiz`), progress (`createProgressStore`, `parseProgress`, `progressSummary`), UI (`ModesProvider`, `useModeRunner`, `ModeSwitcher`, `ModePanel`, `ProgressButton`/`ProgressPage`, `LessonPlayer`, `MiniBoard`).
- `registry`: 5 lesson entries; 5 problems now ship one debug variant each; `problems/kit.ts` gains `broken(reference, edit)` (internal to the registry folder).

Tests: 83 added (925 total), all passing; `tsc -b`, `pnpm lint`, `prettier --check src docs e2e` green; `pnpm build` green with the pre-existing chunk-size warning. e2e: 15/15 pass (new `modes.spec.ts`).

Done-when — **F11 ("each mode can be entered on any board; Debug mode loads a broken design and confirms when it's fixed")**:

- e2e `modes.spec.ts` (production build, real worker), all on the default free board: Sandbox (no panel) → Guided (pick URL shortener; step 2 estimate 30,000 rps passes "ours ≈ 31k rps") → Interview (clock 45:00, brief shows hints hidden, Finish → scorecard) → Learn (cache-aside lesson, mini-board, "Try it on the board" → 4 nodes, quiz 3/3 passed) → Chaos (Traffic spike ×3 → "1 failure scheduled", verdict on the timeline) → Debug ("Rate limiter: API keys travel in the clear" → symptom "Plaintext over the internet"; Security panel "Fix: Encrypt with TLS 1.3" → "Fixed", panel `data-complete=true`) → Sandbox; Progress lists the lesson (100) and the rate limiter (Debug).
- Unit: `runner.test.ts` enters all six modes on one board via `setBoardMode`; `debug.test.ts` checks every shipped variant is drawable (connection + stack checks), broken (symptoms, not healthy), and healthy again once the changed elements are restored from the reference; `ui.test.tsx` covers each panel.

Notes (decisions):

- **ModeController** = pure hooks over the mode's own state + `onAction` for panel actions; the runner (not the controllers) reads the stores, forwards graph changes / results / 1 s ticks, asks for a fresh run on enter, and records progress. A session restarts when the board, its mode or its problem changes. Mode state is in memory (an Interview clock restarts after a reload).
- **Guided** (7 cards): requirements ticked (free board: ≥ 3 written), peak rps (Σ users × rps/user × share × peak) and stored bytes within 2×, ≥ max(2, flows) `VERB /path` endpoints, ≥ 2 entities with ≥ 2 fields, graph has client + service + data store and every flow served (< 1 % errors), every rubric SLO (free board: p99 < 500 ms per flow) and no node > 85 %, no bottleneck + rubric rules pass + a 10× note. Score 100 − 8 per hint (min 40).
- **Interview**: 45 min; follow-ups at 5/15/25/32/38/43 min (data); auto-finish at 0:00. Scorecard = 70 % rubric (SLOs + rules; rules only count on a non-empty, simulated design) + 15 % cost (≤ 1.25× the reference's monthly cost = full, 0 at 3×; the runner simulates the reference in the worker) + 15 % self-review; renormalised when cost is unknown. Hints/reference stay hidden through the problems module's existing `hintsAllowed('interview')`; the scorecard lists the hints afterwards.
- **Debug**: healthy = the variant's `fixedWhenRulesPass` rules report nothing and every rubric SLO holds; "fixed" needs a fresh result showing it broken first, then a fresh healthy one (results older than the last graph change are ignored). Hints are generated: where the fault shows (rules vs metrics) → the changed element (diff vs reference) → `expectedFix`; −25 each. Variants: URL shortener single small API server (SLOs), pastebin missing index (SLOs), rate limiter plaintext gateway, chat ws:// (plaintext-edge), payments ledger in the public subnet (db-internet-reachable). Loading on any board replaces graph + scenario as one undo step and sets the board's problem.
- **Chaos**: presets add one event (start at duration/6, last duration/3) as an undoable `updateScenario`; targets = the problem's availability SLO and loosest p99 SLO (defaults 99 % / 1 s); verdict over the timeline (min availability, max p99, recovery after the last failure).
- **Learn**: lessons are registry entries; the mini-board is an SVG (modes may not import canvas) highlighting each step's `focusIds`, and "Try it on the board" loads it with `replaceGraph`. Pass = ≥ 2/3 right.
- **Progress** lives in localStorage (`sysdraw.progress`, `schemaVersion` 1, Zod-validated, forward `PROGRESS_MIGRATIONS`; unreadable/newer data starts fresh with a warning), separate from the workspace file. An attempt is recorded on completion, or when an unfinished session of ≥ 10 s ends.
- The top-bar `board-mode` test id moved from a text span to the mode `<select>`.

Known gaps / follow-ups:

- **docs:** MODES.md / DATA-MODEL.md should record the progress file, the controller hooks beyond the four in MODES.md (`onTick`, `onAction`, `score`, `subject`, `needsReferenceCost`) and the scoring weights in the next architecture session.
- Board mode/problem changes are not undoable and do not bump the project's `updatedAt` (no store API for it; autosave still saves them).
- Progress is per browser (not exported with the workspace). Interview / Guided state is not persisted across reloads.
- Only security rules exist as registry rules, so Debug faults are either SLO-visible (capacity, missing index) or security-visible; SPOF / hot-partition / cache-stampede variants need engine findings as rules (S19) or chaos-backed checks. Guided's API / data-model checks are format checks, not semantic ones.
- Chaos verdict uses the analytical timeline the engine already produces; no per-flow targets during chaos. Learn quizzes are multiple choice only.
- Tests, build and e2e ran on a Linux copy of the repo (macOS-native `node_modules`); e2e used a local Playwright config pointing at the sandbox's Chromium (not committed). No new dependencies. A `.s18tmp/` folder (source tarball) is left at the repo root because deletes are blocked; git-ignored and safe to delete, as are `.s10tmp`–`.s17tmp`.

Next suggested session: S19 — Evaluator and review rules (engine findings such as SPOF / hot partition as registry rules, `reviewSecurity` merged into findings, one scoring function shared by Interview and the problems module).

## S19 — Design review engine — 2026-11-01

What changed:

- `registry`: `RuleDefinition.appliesTo?` (`RuleAppliesToSchema`: `categories?`, `tags?`, `defIds?`, `needs?: ('scenario' | 'result')[]`; additive, optional). `FixStep` gains `setNodeConfig`, `setNodeScaling`, `setEdgeConfig` (additive union members). `design-tools.ts` (internal helpers for rules: request path from clients, callers/callees, `regionOf`/`enclosingGroup`, `fieldWithRole`, `writeShare`, `maxInstances`/`minInstances`). **20 design rules** in `rules/`: `spof`, `no-lb-before-replicas`, `no-cache-hot-read`, `sync-slow-dependency`, `no-queue-spiky-writes`, `unbounded-retries`, `no-cdn-static-media`, `single-region-global-users`, `db-connections-exceed-limit`, `hot-partition`, `no-idempotency-payments`, `no-timeout-sync-call`, `no-circuit-breaker`, `overloaded-node`, `no-autoscaling`, `stateful-servers`, `db-missing-index`, `single-az`, `queue-without-consumer`, `cross-region-sync-call` (28 rules with S16's 8; "no rate limiting" is S16's `rule.no-rate-limit-public-api`, now shown in the same panel). One-click fixes on 13 of them, only where safe: SPOF (2 replicas + LB on a lone direct edge, or turn on the DB/cache standby), LB insert, Redis cache-aside, retries → 3 + exp backoff, CDN insert, Postgres pooling, idempotency-key store, timeout (3 × callee p99, else 1 s), circuit breaker (50 %, 30 s), scale overloaded stateless compute to ~60 %, autoscaling (¼ fleet ≥ 2 … fleet, 60 %), add index, add a queue worker.
- `engine`: `review/review.ts` — `reviewDesign`, `designFix`, `designRules`, `ruleSkipReason`, `reviewContext`, `reviewKey`, `REVIEW_SEVERITY_RANK`, types `ReviewInput`, `ReviewFinding`, `DesignReview` (exported from `engine/index.ts`). Runs on the main thread (rule functions are not sent to the worker); merges the result's `engine.*` findings that still point at existing ids.
- `canvas`: `review/` — `createReviewStore`, `FindingsPanel`, `useReviewStore(Api)`, `categoryCounts`, `jumpTarget`, `REVIEW_CATEGORIES`/`REVIEW_CATEGORY_LABEL`, view types; `CanvasProvider` takes `reviewStore?`; toolbar "Review" toggle with a critical+error badge.
- `app`: `review/runner.ts` (`startReviewRunner`, `toReviewView`, `applyReviewFix`) + `useReviewRunner`; `security/runner.ts` `planToCommands` maps the 3 new fix steps; AppShell mounts `<FindingsPanel />`.

Public APIs added: engine review exports above; canvas review exports above; registry `RuleAppliesToSchema`, `type RuleAppliesTo`, `RuleDefinition.appliesTo`, 3 `FixStep` kinds. No existing signature changed.

Notes (decisions):

- The task text says `check(graph, result)`; the existing contract is `check(ctx)` with `ctx.graph` / `ctx.result` / `ctx.scenario`, so rules keep that (no API break for S16 rules, modes and problems).
- `appliesTo` doubles as coverage: the panel lists rules "not applicable" with the reason (e.g. "needs a simulation result" until the first run finishes).
- Thresholds (in the rule files): hot read ≥ 1 000 rps or ≥ 70 % DB utilisation with < 50 % writes; slow dependency p99 ≥ 500 ms; spiky = peak ≥ 3× or a ≥ 2× spike event, write-heavy ≥ 30 % of steps; retries > 3 or backoff `none`; overloaded ≥ 85 % (≥ 100 % critical); hot partition skew ≥ 20 % and ≥ 2× fair share; missing index on ≥ 100 k rows; global users = two user regions ≥ 10 % each and ≥ 3 000 km apart; Postgres without pooling capped at 100 connections, unknown pool = 10 per instance.
- Payments are recognised by label (/pay|checkout|billing|charge|ledger|wallet|stripe/) and satisfied by a callee whose label mentions idempotency/dedup — there is no idempotency field in the data model.
- Tests: `registry/rules/design-rules.test.ts` (positive + negative fixture per rule, fix plans applied and re-checked), `engine/review/review.test.ts`, `canvas/review/review.test.tsx`, `app/review/runner.test.ts`; `registry.test.ts` now expects 28 rules / 118 entries. `no-cache-hot-read` is tagged `caching` (not `cache`) so `list({ tag: 'cache' })` still returns only components.

Tests: 102 added (1027 total), all passing; `tsc -b`, `pnpm lint`, `prettier --check src docs e2e` green; `pnpm build` green with the pre-existing chunk-size warning. e2e not re-run (no existing selector matches "Design review").

Known gaps / follow-ups:

- No shared scoring function yet (Interview / problems still score rubric rules via `modes/evaluate.ts`); rubric items can now reference the 20 design rules, but no problem does yet.
- The Security panel still shows its own S16 review; the Review panel repeats security findings under "Security" (one place to see everything). A later session could make the Security panel the overlay legend only.
- Result-based rules use the latest finished result for the board, which can trail an edit by the 300 ms debounce; findings pointing at deleted ids are dropped.
- No canvas highlight of finding targets beyond selection + focus; no e2e for the panel.
- Debug variants can now use design rules (`fixedWhenRulesPass`) for SPOF / hot-partition / missing-cache faults.
- Tests and build ran on a Linux copy (macOS-native `node_modules`). `.s19tmp/` (source tarball) is left at the repo root because deletes are blocked; safe to delete.

Next suggested session: S20 — one scoring function shared by Interview and the problems module, using `reviewDesign` + SLOs; add design-rule rubric lines and Debug variants (SPOF, hot partition, missing cache).

## S20 — Back-of-envelope calculator — 2026-11-01

What changed:

- `estimator` (was a scaffold): pure math in `estimate.ts` — inputs DAU, requests/user/day, read:write, object size, retention, peak factor, replication, hot-data % (Zod-validated) → requests/day, QPS avg/peak and read/write split, storage per day / per year (× 365 × replication) / kept over retention, ingress/egress avg + peak (bytes/s and bits/s), cache for hot data (hot % × reads/day × size). Every result is an `EstimateLine` with its symbolic formula, the formula with values filled in, and an optional caveat. `scenario.ts` — `scenarioPatchFromEstimate` builds the "Push to scenario" patch. `latency.ts` + `LatencyCard` — latency numbers every engineer should know (log-scale bars, "if L1 = 1 s" column, rules of thumb). `draft.ts` — form parsing (`100M`, `1.5k`, `2,000`) with per-field errors. `EstimatorPanel` / `EstimatorButton` (dialog; the draft survives closing it). Own small `Dialog.tsx` (copy of the problems one, since estimator may import only core).
- `app`: `estimator/EstimatorTopBarButton` + `push.ts` (`pushEstimateToBoard` = `updateScenario`, one undo step, plus a notice); the AppShell top bar gets "Estimate".

Public APIs added: everything in `src/estimator/index.ts` (see its README). No existing API changed.

Notes (decisions):

- Push maps the estimate onto the engine's load formula λ = users × rpsPerUser × share × peak: users = DAU (spread over the scenario's regions in their current proportions, else `north-america`), rpsPerUser = actions ÷ 86 400, peakMultiplier = peak factor, so the simulated average equals QPS_avg. The daily cycle is turned off (the peak factor already is the busiest hour) and payloads become the per-request average (req = write share × size, res = read share × size) so simulated bandwidth matches. `usersByRegion` is documented as concurrent users; with DAU and a per-day rate the product is the same.
- Flow shares: read flows share the read fraction and write flows (any `write` step) the write fraction, keeping their relative weights; if all flows are reads (or all writes) they get all traffic; no flows → one `flow_estimator` (empty path, follows the graph). The panel lists these effects before you push.
- Cache uses the classic "20% of daily read volume" (an upper bound; noted in the UI).

Tests: 33 added (1060 total) — `estimator/estimate.test.ts`, `scenario.test.ts`, `latency.test.ts`, `EstimatorPanel.test.tsx`, `app/estimator/estimator.test.tsx` (F12: DAU 100M × 10/day shows 11.6k rps; push → engine `generateLoad` gives 11 574 avg / 23 148 peak rps; undo restores the scenario). `tsc -b`, `pnpm lint`, `prettier --check src docs e2e` green; `pnpm build` green with the pre-existing chunk-size warning. Checked in Chromium (vite preview): dialog, push, notice, inspector shows the new users and payloads.

Known gaps / follow-ups:

- Estimator inputs are not saved with the board (kept only while the app is open); a board-level field needs a core schema change + migration.
- No "pull from scenario" (pre-filling inputs from the scenario or a problem's scale numbers); problems could pass their DAU/ratio presets.
- On a board with no flows the push can't split read/write traffic (one graph-following flow); storage/cache numbers are not pushed into component configs.
- No e2e for the dialog. Tests/build ran on a Linux copy (macOS-native `node_modules`); `.s20tmp/` (source tarball) is left at the repo root because deletes are blocked — git-ignored, safe to delete.

Next suggested session: S21 — Polish (Lighthouse a11y ≥ 90, 300-node perf test), plus the S19 follow-up: one scoring function shared by Interview and problems.

Files touched: `src/estimator/{index.ts, README.md, estimate.ts, scenario.ts, latency.ts, draft.ts, Dialog.tsx, EstimatorPanel.tsx, LatencyCard.tsx, estimate.test.ts, scenario.test.ts, latency.test.ts, EstimatorPanel.test.tsx}`, `src/app/estimator/{EstimatorTopBarButton.tsx, push.ts, estimator.test.tsx}`, `src/app/layout/AppShell.tsx`, `src/app/README.md`, `docs/PROGRESS.md`.

## S21 — UX polish and performance — 2026-11-01

What changed:

- **Theme** (`app/ui/`): light / dark / system. The resolved theme is the `dark` class on `<html>` (+ `color-scheme`); `index.css` binds Tailwind's `dark:` variant to that class (`@custom-variant`), the trace colours follow it, and an inline script in `index.html` applies the saved theme before first paint. Top-bar button cycles light → dark → system. React Flow's `colorMode` follows the class (`canvas/color-mode.ts`, no app import).
- **UI preferences** (`app/ui/ui-store.ts`): `createUiStore` — theme, Projects/Palette collapsed, metrics height/maximised, plus transient command-palette / shortcut-sheet open state. Saved per browser in localStorage `sysdraw.ui` (`schemaVersion` 1, Zod; unreadable/newer data → defaults). Not part of the workspace file.
- **(a) Collapsible Projects + Palette**: "Hide" buttons in both panel headers; collapsed panels fold into a 40 px left rail (shown only while something is collapsed, so collapsing gives the canvas room) with buttons to bring each back. Ctrl/⌘+B toggles both.
- **(b) Expandable Metrics**: the drawer's top edge is a WAI-ARIA window splitter (drag up/down; ↑/↓, Page Up/Down, Home = smallest, End/Enter = maximise; double-click = maximise) and the header has Maximise/Restore. Height is capped to the window (`calc(100dvh - 17rem)`); size persists via the UI store. Failures over time now gets real room.
- **Command palette** (Ctrl/⌘+K, top-bar "Search"): `app/commands/commands.ts` builds plain-data commands from the stores and registry — undo/redo/delete/clear selection, new/duplicate board, snapshot, save, run simulation, trace/security/review panels, theme, panels, shortcut sheet, "Go to <project / board>", one "Add <component>" per registry component on the board's provider (placed right of the top-level nodes, selected and zoomed to), and "Load 300-node performance board". `rankCommands`: prefix < word start < substring < keywords; fuzzy only when nothing else matches; disabled commands show their reason. Combobox + listbox with `aria-activedescendant`.
- **Shortcut sheet** ("?" or the keyboard icon): rendered from `shortcutSheet()` = app keys (`APP_SHORTCUT_KEYS`) + the canvas's own `SHORTCUT_HELP` + gestures. App keys live in `appShortcutFor` (Ctrl/⌘+K and Ctrl/⌘+S also work in text fields; ? and Ctrl/⌘+B do not).
- **Error boundaries** (`app/layout/ErrorBoundary.tsx`): top bar, projects, palette, board tabs, canvas, side panels, metrics, inspector, plus a root one in `main.tsx`. Fallback = region name, message, Try again, Copy details; canvas/metrics/inspector/side panels reset when the open board changes.
- **Empty states**: empty canvas card (palette, Ctrl/⌘+K, Problems); metrics drawer explains what to add before the first run.
- **Canvas performance (300 nodes)**:
  - `canvas/reuse.ts`: `reuseUnchanged` keeps previous React Flow node/edge objects when nothing visible changed; BoardCanvas folds only changed nodes into its local copy. A click re-renders 1–2 nodes instead of all 300.
  - React Flow props (`defaultEdgeOptions`, `snapGrid`, `multiSelectionKeyCode`, `fitViewOptions`) are module constants — inline literals were re-rendering all 844 edges on every canvas render (e.g. each selection).
  - `maxEdgeRps` cached per result object (was O(E²) per store update).
  - `onlyRenderVisibleElements` from 150 nodes.
  - Level of detail (`canvas/lod.ts`): below 0.5× on boards with ≥ 100 nodes, nodes draw border colour + label (handles kept in layout but not painted), edge labels and the dot grid are skipped; selected / traced / security-highlighted elements keep full detail.
  - While drag-panning the viewport gets its own compositor layer (`canvas/canvas.css`, toggled by `onMoveStart/End`, not for wheel zoom).
  - Measured on the fixture in headless Chromium (software raster, 2 vCPU): pan 15 → 51 fps, wheel zoom 17 → 31, select 7 → 30.
- **300-node fixture** (`app/perf/fixture.ts`): 1 client → 4 LBs → 280 app servers → 5 Redis + 10 Postgres, 844 connections, one `batch` of ordinary `addNode`/`connect` commands (registry defaults and stacks, deterministic ids). Open with `?fixture=perf-300` or the command palette.
- **Accessibility**: light-mode grey text moved from `slate-400` (2.6:1) to `slate-500`, and grey text without a dark variant got `dark:text-slate-400` (mechanical sweep across UI modules — class strings only); icon buttons are 24 px targets; board tabs open their actions menu from the tab (right-click, Shift+F10, Menu key) and the ⋯ is pointer-only, with the menu portalled out of the tablist (a tablist may contain only tabs); board tabs sit in a `nav` landmark; React Flow attribution at AA contrast.

Public APIs added (all additive, nothing existing changed):

- `metrics-ui`: `MetricsDrawer` optional `size?` / `onSizeChange?`; exports `DrawerSize`, `clampDrawerHeight`, `drawerBodyHeight`, `resizeByKey`, `DRAWER_DEFAULT_HEIGHT`, `DRAWER_MIN_HEIGHT`, `DRAWER_MAX_HEIGHT`.
- `app`: `AppShell` optional `uiStore?` (tests). Internal to app: `createUiStore`, theme helpers, `buildCommands`/`rankCommands`, `CommandPalette`, `ShortcutSheet`, `ErrorBoundary`, perf fixture. `ProjectSidebar` gets optional `onCollapse`; workspace `Menu` gets optional `open`/`onOpenChange`/`owner`.
- `canvas`: no index.ts changes (reuse/LOD/colour mode are internal).

Tests: 46 added (1106 total), all passing — `app/ui/ui-store.test.ts`, `app/commands/commands.test.ts`, `app/perf/fixture.test.ts` (valid graph, one undo step, deterministic, engine run < 1 s), `app/layout/ErrorBoundary.test.tsx`, `app/layout/AppShell.s21.test.tsx`, `canvas/reuse.test.ts` (one selected node = one changed object, no edge changes, derive < 50 ms), `metrics-ui/drawer-size.test.tsx`; `Workspace.test.tsx` opens board menus from the tab. `tsc -b`, `pnpm lint`, `prettier --check src docs e2e` green; `pnpm build` green with the pre-existing chunk-size warning. **e2e: 17/17 pass**, including new `e2e/perf-300.spec.ts`. **Lighthouse accessibility: 100** on `/` and on `/?fixture=perf-300`; axe-core reports no WCAG 2.2 AA / best-practice violations in light or dark with the board, command palette, shortcut sheet and collapsed panels.

Known gaps / follow-ups:

- **60 fps is not proven here.** The sandbox rasterises in software; the perf e2e defaults are regression guards (pan ≥ 30, zoom/select ≥ 20 fps). On the Mac run `PERF_MIN_FPS=55 PERF_MIN_FPS_INTERACT=55 pnpm e2e perf-300` for the real 60 fps check. Wheel zoom is the slowest interaction (all 844 bezier edges repaint per zoom step); next step would be canvas-drawn edges at low detail or a single SVG path per edge bundle.
- The command palette can't open dialogs owned by other modules (Problems, Estimator, Progress) or run canvas-internal actions (select all, auto-layout, group) — they have no public API to trigger; a later session could expose `open()` actions.
- Ctrl/⌘+B is Firefox's bookmarks sidebar; the app prevents it while focused.
- Board tab menus: the ⋯ is mouse-only by design now; keyboard users use Shift+F10 / Menu key (announced via `aria-keyshortcuts`). axe's best-practice "region" rule notes the portalled menu while it is open (Lighthouse doesn't score it).
- `src/canvas/README.md` is 33 lines (was already 32; limit 30).
- Tests, build, e2e and Lighthouse ran on a Linux copy (macOS-native `node_modules`); e2e used a local Playwright config pointing at the sandbox's Chromium (not committed). No new dependencies, so no `pnpm install` needed. `.s21tmp/` (source tarball) is left at the repo root because deletes are blocked — git-ignored, safe to delete, as are `.s10tmp`–`.s20tmp`.

Next suggested session: S22 — expose open/trigger actions from problems/estimator/modes/canvas so the command palette covers everything; GPU-machine 60 fps confirmation; then the S19 follow-up (one scoring function shared by Interview and problems).

Files touched: `index.html`, `docs/PROGRESS.md`, `e2e/perf-300.spec.ts`; `src/app/{README.md, index.css, main.tsx}`, `src/app/layout/{AppShell.tsx, AppShell.s21.test.tsx, ErrorBoundary.tsx, ErrorBoundary.test.tsx}`, `src/app/ui/{ui-store.ts, ui-store.test.ts, theme.ts, context.ts, Dialog.tsx}`, `src/app/commands/{commands.ts, commands.test.ts, shortcuts.ts, CommandPalette.tsx, ShortcutSheet.tsx}`, `src/app/perf/{fixture.ts, fixture.test.ts}`, `src/app/workspace/{BoardTabs.tsx, Menu.tsx, ProjectSidebar.tsx, ProviderSwitcher.tsx, SaveStatus.tsx, SnapshotsPanel.tsx, Workspace.test.tsx}`; `src/canvas/{BoardCanvas.tsx, README.md, overlay.ts, reuse.ts, reuse.test.ts, lod.ts, color-mode.ts, canvas.css, Palette.tsx}`, `src/canvas/nodes/ComponentNode.tsx`, `src/canvas/edges/ProtocolEdge.tsx`, `src/canvas/{review/FindingsPanel.tsx, security/SecurityPanel.tsx, trace/TracePanel.tsx}`; `src/metrics-ui/{MetricsDrawer.tsx, drawer-size.ts, drawer-size.test.tsx, index.ts, README.md, FailuresPanel.tsx, FormulaValue.tsx, NodeDetail.tsx}`; contrast-only class changes in `src/estimator/{Dialog.tsx, EstimatorPanel.tsx, LatencyCard.tsx}`, `src/inspector/{Inspector.tsx, form/SchemaForm.tsx, geo/UsersMap.tsx, panels/DocsView.tsx, panels/EdgeNetwork.tsx, panels/EdgePanel.tsx, panels/ProviderInfo.tsx, panels/ScaleActions.tsx, panels/ScenarioPanel.tsx, panels/common.tsx}`, `src/modes/ui/{ChaosPanel.tsx, Checks.tsx, DebugPanel.tsx, GuidedPanel.tsx, InterviewPanel.tsx, LearnPanel.tsx, ModePanel.tsx, ModeSwitcher.tsx, ProgressPage.tsx, styles.ts}`, `src/problems/{Dialog.tsx, ProblemBrief.tsx, ProblemBrowser.tsx, ProblemDetails.tsx}`.

## S22 — Sample reference board: E-commerce storefront & checkout — 2026-11-02

What changed:

- **No board catalog existed**, so the sample uses the smallest existing data-driven mechanism that makes a board discoverable and loadable: a problem registry entry (`problem.sample-ecommerce`, tags `sample` + `reference-board`, title "Sample board: E-commerce storefront & checkout", level 4). To open it: Problems → Tag "sample" → Start from "Reference solution" (any mode except Interview) → a new board with the graph and its peak scenario. No UI or engine code changed.
- `src/registry/problems/ecommerce-storefront/index.ts`: 26 nodes, 33 edges, 8 groups. All 9 component categories are used: clients, network (DNS, CDN, API gateway, service mesh), security (DDoS shield, WAF, auth server, bastion, secrets manager, KMS, IAM), compute (2 Kubernetes services + Kubernetes workers, serverless mailer), cache (Redis), database (Postgres HA + DR copy, Elasticsearch, KV carts, ClickHouse), storage (object store), messaging (event stream, queue) and observability (Prometheus). Groups: us-east region → VPC → DMZ / private services / data / private async-worker subnets, plus a us-west-2 DR region with a data subnet. Left-to-right layout in column bands, one per zone, so group boxes never overlap.
- 7 flows (images via CDN, product page cache-aside, search, clickstream, add to cart, sign in, place order). Peak is about 100k rps on the generic provider: p99 125–159 ms, every node under 0.6 utilisation, no bottlenecks, availability ≈ 100 %, about $383k/month (mostly egress). **The full design review (28 rules) reports nothing.** The same holds after switching to AWS, GCP or Azure (costs $595k / $677k / $631k).
- `NOTES.md` beside the entry is the companion: main paths, why each component is there, trade-offs, limits and reusable patterns. The in-app summary, requirements and 6 hints cover the same points.
- `problems/kit.ts`: `NodeOptions.autoscale?` (additive; internal to the registry folder).

Public APIs added: none. No existing API changed, no saved-format change, no migration. `src/registry/README.md` mentions the sample.

Tests: new `src/app/problems/sample-board.test.ts` (8 checks). They cover: discoverable by tag and title; loads as a reference in one step; all 9 categories used; every node is connected, and only control-plane, monitoring, ops and batch-sink nodes are off flow paths; left-to-right order with no overlapping nodes; sibling group boxes and outside nodes don't overlap; data stores sit in data subnets and edge services in the DMZ; peak run under 0.75 utilisation with an empty design review. The generic reference checks in `references.test.ts` / `problems.test.ts` also run on it. Expected problem counts went from 10 to 11 in `registry.test.ts` (size 118 → 119), `problems.test.ts`, `references.test.ts`, `problems/library.test.ts`, `problems/ProblemBrowser.test.tsx` and `e2e/problems.spec.ts`. Results: 1122 tests pass; `tsc -b`, `pnpm lint`, `prettier --check src docs e2e` and `pnpm build` are green (pre-existing chunk-size and dynamic-import warnings only). e2e `problems` + `modes`: 2/2 pass. Checked in Chromium (vite preview): the browser lists it under tag "sample", and Start → Reference renders 26 nodes, 33 edges and 7 groups with no page errors.

Known gaps:

- **A sample is a "problem" in the data model**, so it shows in the problem count, Guided/Interview/Debug modes and Progress. The rubric holds on the reference, so it works as a practice problem too. A dedicated `sample` kind or a browser filter section would separate them; that needs a core schema change.
- **AZ groups are not drawn.** A node belongs to one group, and subnets carry the security zones. Multi-AZ is expressed in config (Postgres HA, Redis replicas, mesh and pod replicas); see NOTES.md.
- **The DR copy is written by the event workers.** Postgres has no out port, so there is no DB → DB replication edge (same approach as the Payment system reference).
- **ClickHouse is off the flow paths.** The engine counts one insert per request that reaches it, so the clickstream flow stops at the batching workers.
- The scenario uses one payload size for every flow, so egress cost is approximate.
- Tests, build and e2e ran on a Linux copy (macOS-native `node_modules`); e2e used a local Playwright config pointing at the sandbox's Chromium (not committed). `.s22tmp/` (source tarball) is left at the repo root because deletes are blocked; it is git-ignored and safe to delete.

Next suggested step: decide whether samples deserve their own registry kind or browser section, then add more samples (e.g. a multi-region active-active chat, or a Cassandra/MongoDB-backed design) using the same pattern. Also expose per-flow payloads in the scenario.

Files touched: `src/registry/problems/ecommerce-storefront/{index.ts, NOTES.md}` (new), `src/registry/problems/kit.ts`, `src/registry/README.md`, `src/app/problems/sample-board.test.ts` (new), `src/app/problems/references.test.ts`, `src/registry/problems/problems.test.ts`, `src/registry/registry.test.ts`, `src/problems/library.test.ts`, `src/problems/ProblemBrowser.test.tsx`, `e2e/problems.spec.ts`, `docs/PROGRESS.md`.

## S23 — Anti-pattern sample board: Clinic patient portal — 2026-11-02

What changed:

- **New registry entry `problem.antipattern-patient-portal`** ("Anti-pattern sample: Clinic patient portal (intentionally insecure)", level 2, tags `sample`, `anti-pattern`, `security`, `healthcare`, …; deliberately no `company:` tag so a broken design is not tied to a real company). It uses the existing sample mechanism (a problem entry, S22) and the existing Debug-mode mechanism (S18): the **broken board is `debugVariants[0]`** (`fixedWhenRulesPass`: db-internet-reachable, open-admin-ports, plaintext-edge, missing-service-auth, unbounded-retries, spof) and the **corrected board is `referenceSolutions[0]`**. Open it with Problems → Tag "anti-pattern" → Debug → "Broken design"; the corrected one with Sandbox → "Reference solution". No UI, engine, rule or schema code changed.
- `src/registry/problems/antipattern-patient-portal/index.ts`: one `portal('broken' | 'fixed')` builder makes both boards from the same keys (same node/edge/group ids, so Debug mode's diff and hints work). Broken board: 9 nodes, 9 edges, 5 groups — patients and staff → load balancer (plain HTTP :80) → API gateway (auth off) → portal monolith (1 small VM, in-memory sessions) → records Postgres (no standby) / lab service on Kubernetes (10 immediate retries, no timeout, plain HTTP) / documents bucket; the admin console is a public VM that bypasses the gateway; the records DB and bucket sit in a subnet with a public route; security groups allow 0.0.0.0/0 on 5432 and SSH 22. Security-group rules are set after `design().build()` (the kit leaves them empty). The corrected board adds a bastion, a Redis cache and a secrets manager and fixes zones, TLS/mTLS, scaling, HA, retries and the admin path.
- Scenario: 250k patients in North America, 2× peak ≈ 10k rps over 5 flows. Broken: portal saturated (≈ 105 %), records ≈ 87 %, patient flows p99 ≈ 7 s (SLOs 300/400 ms breached), ≈ $31k/month. Corrected: portal ≈ 19 %, records ≈ 46 %, appointment p99 ≈ 100 ms, labs ≈ 125 ms.
- **Review on the broken board (after a run): 22 findings from 14 existing rules — 5 critical, 6 error, 8 warning, 3 info.** No engine (malformed-data) findings and no security-group-blocks findings. The corrected board leaves one documented warning (`rule.single-region-data`).
- `NOTES.md` beside the entry: how to open it, the severity mapping (ERROR = `critical` + `error`, WARNING = `warning`, INFO = `info`), a table of all 17 intended issues (rule, severity, impact, remediation), the flaws no rule reports yet, how the corrected board fixes each, and limits. The entry's requirements, summary and the variant title say it is intentionally broken.

Public APIs added: none. No existing API, schema or saved format changed; no migration.

Tests: new `src/app/problems/antipattern-board.test.ts` (7: discoverable + labelled; loads in Debug mode in one step and matches the variant; every edge drawable and no engine findings on either board, distinct positions; simulation symptoms; exact rule × severity tally incl. all four severities + security-panel rules; corrected board leaves only the single-region warning and is "healthy" in Debug mode) and `src/registry/problems/antipattern-patient-portal/notes.test.ts` (2: NOTES.md names every triggered/rubric/fixedWhenRulesPass rule and the severity mapping). The generic reference, problem-content and debug-variant suites run on the new entry too (including Debug mode's "restore what was broken ⇒ healthy" check). Count updates 11 → 12 problems (registry size 119 → 120) in `registry.test.ts`, `problems.test.ts` (+ new id; company-tag check skipped for `anti-pattern`), `references.test.ts`, `library.test.ts`, `ProblemBrowser.test.tsx`, `e2e/problems.spec.ts`; `sample-board.test.ts` now expects the `sample` tag to _contain_ the e-commerce sample. Results: 1141 tests pass; `tsc -b`, `pnpm lint`, `prettier --check src docs e2e`, `pnpm build` green (pre-existing chunk-size warning only). e2e not run this session (count change only).

Known gaps:

- **No rule exists** for: gateway with `authMode: 'none'` or an unreachable rate limit (rules read the gateway's control tags, not its config); bucket `publicAccess` / `encryptionAtRest`; plaintext database protocols inside one zone; bucket versioning. Listed in NOTES.md as follow-up rules. `rule.stateful-servers` only fires from 2 replicas (users see it if they scale out without making the portal stateless).
- **One scenario for two boards.** Flow paths follow the broken board, so on the corrected board the cache, bastion and secrets manager are beside the paths (the cache's hit rate is not credited) and the staff flow still reads staff → admin console. A per-reference scenario (or flows that follow the graph) would fix it.
- Debug mode's generic first hint says the fault shows "in the security review, not in latency"; here it shows in both (hint text lives in `modes`).
- The corrected board keeps `rule.single-region-data` (no cross-region copy drawn).
- Tests/build ran on a Linux copy in the session VM (macOS-native `node_modules`).

Next suggested step: add the follow-up rules above (gateway config, bucket public access/encryption, plaintext DB in-zone) as narrowly scoped registry rules with tests, then let samples carry their own scenario per board.

Files touched: `src/registry/problems/antipattern-patient-portal/{index.ts, NOTES.md, notes.test.ts}` (new), `src/app/problems/antipattern-board.test.ts` (new), `src/app/problems/{references.test.ts, sample-board.test.ts}`, `src/registry/problems/problems.test.ts`, `src/registry/registry.test.ts`, `src/problems/{library.test.ts, ProblemBrowser.test.tsx}`, `e2e/problems.spec.ts`, `src/registry/README.md`, `docs/PROGRESS.md`.

## S24 — Workspace space: collapsible Inspector, hideable minimap, resizable request trace — 2026-11-02

**Scope assessment (given before building): local layout/control changes, no workspace redesign.** S21 already had the patterns: a rail for collapsed panels, a resizable drawer with a keyboard splitter, and versioned UI prefs. So the existing workflow and layout are unchanged unless the user collapses or resizes something.

What changed:

- **Inspector collapse (c)** (app only). "Hide Inspector" button in its header. While collapsed, a 40 px right rail shows "Show Inspector" with a vertical "Inspector" label (`aria-expanded` / `aria-controls`). Keyboard focus moves to the restore button and back (`useCollapseFocus`; only when focus was lost, including browsers that keep focus on a hidden button). There is also a command-palette command, "Collapse / Expand Inspector panel". Ctrl/⌘+B still toggles only the left panels. Collapsing gives the canvas +248 px (measured: 288 → 536 px at 1024 wide; 1184 → 1432 px at 1920 wide).
- **Minimap hide/show (d)** (canvas). A map button in the React Flow zoom controls (bottom-left) is always present: `aria-pressed`, labelled "Hide minimap" / "Show minimap". While the minimap is hidden, a "Show minimap" button sits where it was (bottom-right). Clicking that button moves focus to the controls toggle. There is also a palette command, "Hide / Show minimap".
- **Resizable request trace (e)** (canvas). A vertical separator on the panel's left edge works with the pointer (drag, with pointer capture) and the keyboard (←/→ 24 px, Page Up/Down 120 px, Home = minimum, End = expanded, Enter or double-click = toggle expanded), following the WAI-ARIA window-splitter pattern with `aria-valuenow`/`valuetext`. An Expand / Restore button sits in the header. CSS width is `min(stored px, 70%)` of the row beside the canvas, so the canvas keeps ≥ 30 % at any viewport. The minimum is `min(320px, 70%)`; the stored width is clamped to 320–2000. There is also a palette command, "Expand / Restore Request trace", which opens the trace if it is closed. The sequence diagram's lifelines spread with the width.
- **Persistence**: the app already had an appropriate mechanism (S21 `sysdraw.ui` localStorage prefs, Zod, `schemaVersion` 1), so the four choices persist there: `inspectorCollapsed`, `minimapVisible`, `traceWidthPx`, `traceExpanded`. The new fields are `.default(...)`, so prefs saved before S24 load with every earlier choice kept, and the version stays 1 (additive). None of this is in the workspace/board file, so there is no migration.

Public APIs added (all additive and optional; nothing existing changed):

- `canvas`: `BoardCanvas` optional `minimap?` / `onMinimapChange?`; `TracePanel` optional `size?` / `onSizeChange?`; exports `TraceSize`, `clampTraceWidth`, `traceWidthCss`, `resizeTraceByKey`, `DEFAULT_TRACE_SIZE`, `TRACE_DEFAULT_WIDTH`, `TRACE_MIN_WIDTH`, `TRACE_MAX_WIDTH`, `TRACE_MAX_SHARE`. With no props, both components keep their own state, defaulting to the previous behaviour: minimap shown, 384 px trace.
- `app` (internal): `UiState.setInspectorCollapsed`, `setMinimapVisible`, `setTraceWidth`, `setTraceExpanded`; `UiPrefs` gains the four fields above.

Tests: 39 added (1161 total), all passing.

- `canvas/trace/trace-size.test.tsx` (3 helper tests; 5 panel tests: separator semantics, keyboard, pointer drag with clamp and drag-end, Expand button and double-click, size kept across close/reopen).
- `canvas/minimap.test.tsx` (hide → both restore points → show; focus hand-off; controlled mode).
- `app/ui/ui-store.test.ts` (4: pre-S24 prefs load with defaults; invalid width rejected; persist + clamp; Ctrl+B leaves Inspector alone).
- `app/layout/AppShell.s24.test.tsx` (4: rail + focus round-trip, restored-collapsed on load, minimap pref, trace size pref).
- `app/commands/commands.test.ts` (1).

`tsc -b`, `eslint .`, `prettier --check src docs e2e` and `pnpm build` are green (pre-existing chunk-size and dynamic-import warnings only). Checked in headless Chromium on the built app (`?fixture=perf-300`) at 1024×700 and 1920×1080: Inspector hide moves focus to "Show Inspector"; minimap hides and comes back; dragging the trace edge far left stops at 70 % of the row (375 px of 536 at 1024; 1002 of 1432 at 1920); Home → 320 px; all four prefs survive a reload; no page errors. A lucide icon in React Flow's controls rendered as a filled blob, so it now sets `fill: none`.

Known gaps:

- **At narrow viewports with everything open the canvas is still tight.** At 1024 px with Projects, Palette, Inspector and an expanded trace, the canvas keeps 30 % of a 536 px row (≈ 160 px). Collapsing panels is the remedy; there is no automatic collapse by breakpoint.
- The other right-hand panels (Security, Review, Mode) are still fixed width. They could reuse `trace-size.ts` if wanted.
- There is no dedicated keyboard shortcut for the Inspector or minimap (command palette only), to avoid browser-reserved combos. The rail and controls buttons are tab-reachable.
- e2e not added; checks above were a one-off Playwright script. Tests, build and the browser check ran on a Linux copy (macOS-native `node_modules`). `.s24tmp/` (built `dist` tarball) is left at the repo root because deletes are blocked. It is git-ignored and safe to delete.

Next suggested step: an e2e spec for the three controls (including real pointer drag and focus order). Optionally, breakpoint-based auto-collapse of the Inspector below ~1100 px, and the same resize handle for Security/Review panels.

Files touched: `src/canvas/{BoardCanvas.tsx, index.ts, README.md, minimap.test.tsx (new)}`, `src/canvas/trace/{TracePanel.tsx, trace-size.ts (new), trace-size.test.tsx (new)}`, `src/app/layout/{AppShell.tsx, AppShell.s24.test.tsx (new)}`, `src/app/ui/{ui-store.ts, ui-store.test.ts}`, `src/app/commands/{commands.ts, commands.test.ts}`, `src/app/README.md`, `docs/PROGRESS.md`.

## S23 (field help) — Explain confusing component configuration fields — 2026-11-02

(Task id S23 is also used by the anti-pattern sample above; this entry is the config-field-help task.)

What changed:

- **Per-component help for the shared Scaling fields.** `scaling.replicas`, `instanceType` and `autoscale` come from core's `NodeScalingSchema`, so every component showed the same text ("Identical instances behind a load balancer"), which is wrong for most stores and managed services. Each of the 38 components now declares what they mean for it with `.meta(scalingHelp({ replicas, autoscale?, instanceType? }))` on its `configSchema`. This uses the existing schema-meta convention (like `.meta({ scaling })` and `.meta({ perfEffect })`), so no core schema change. The texts were written from what the engine actually does (`engine/scaling/pools.ts`, `cost.ts`, `queueing/node.ts`, behaviors):
  - **Interchangeable instances** (app server, reverse proxy, auth server, bastion, service mesh): requests split evenly; not backups or separate services; 2+ clears the SPOF review.
  - **Read replicas** (Postgres, SQL, Aurora, MongoDB, Redis — single-writer): `1 = primary`; each extra replica adds one read replica per shard _on top of_ the config field. The help also says what replicas are **not**: not a failover standby (High availability / Multi-AZ), not a backup. It advises using the config field.
  - **Cluster nodes** (Cassandra: RF capped at node count; Elasticsearch data nodes; Kafka brokers; RabbitMQ brokers; ClickHouse servers; Kubernetes worker nodes, not pods).
  - **Per-shard/partition copies** (in-memory cache, Memcached, NoSQL, event stream): throughput only; memory/data copies come from the shard / replication-factor fields.
  - **Ignored / keep at 1** (client; serverless function — concurrency limit rules; coordination — ensemble is Members; DynamoDB-style KV and Spanner — capacity is partitions/nodes; DDoS shield — one subscription).
  - **Managed services**: simulated capacity units. Billing per request means no cost change (API gateway, CDN, queue, topic, IAM, object storage, KV). For services with an hourly fee (LB, DNS, WAF, KMS, secrets manager), each unit adds that fee.
  - Component-specific autoscale/instance-type text where it differs: e.g. Kubernetes = cluster autoscaler and worker-node size; Postgres = size of the only writer; serverless instance type = memory size.
- `src/inspector/panels/scaling-help.ts`: `scalingHelpFor(def)` reads the meta key; it falls back to the previous generic text for anything missing or malformed. `NodePanel` uses it for the Scaling form's help, which keeps being rendered under the field with `aria-describedby` as before.
- **Config field descriptions clarified** (only where ambiguous or misleading):
  - Redis `replicasPerShard` (reads only with Read preference = replicas, billed either way) and `persistence` (what each mode loses, write cost, "not replication").
  - Elasticsearch `replicasPerShard`: the old text claimed search throughput, which the engine doesn't model. Search capacity comes from data nodes.
  - ClickHouse `replication` and NoSQL `replicationFactor` (storage copies only); Cassandra RF (capped at node count).
  - RabbitMQ `queueType` / `persistent` (durability vs replication, write cost).
  - Serverless `memoryMb`: limits only; speed and cost come from the instance type.
  - Marked "not simulated yet": in-memory cache `replicasPerShard`, NoSQL `consistency`, SQL `replication`, queue `consumers`, stream `consumerGroups`, Kafka `minInsyncReplicas`.
- Self-evident fields were left alone. No engine code, defaults or schema shapes changed, so simulation results are unchanged.

Public APIs added: none. No exported signature changed; `scaling-help.ts` (registry) and `panels/scaling-help.ts` (inspector) are internal. New convention: the `scalingHelp` meta key on a component's `configSchema` (documented in both READMEs).

Tests:

- New `src/registry/scaling-help.test.ts` (7 checks):
  - every component declares valid help;
  - single-writer stores say `1 = …`, read, "on top of", and Postgres/SQL say "not a failover standby";
  - platform-scaled functions say "Ignored";
  - $0/h services say "per request";
  - clients say "Not used";
  - length ≤ 400 chars and ≤ 5 sentences;
  - helpers validate.
- New `src/inspector/scaling-help.test.tsx` (7 checks):
  - fallback and malformed meta;
  - Postgres, app server, Cassandra and serverless Replicas inputs are `aria-describedby` their own text, and the generic text is gone;
  - Kubernetes instance-type help.
- Results: 1175 tests pass. `tsc -b`, `eslint .`, `prettier --check src docs e2e` and `pnpm build` are green (pre-existing chunk-size and dynamic-import warnings only). This ran on a Linux copy (macOS-native `node_modules`). No browser check was done; rendering is covered by the jsdom tests.

Known gaps / follow-ups (engine semantics found during the audit; help describes current behaviour, not these fixes):

- **Two knobs for read replicas** on single-writer stores: `scaling.replicas − 1` is added to the `readReplicas`-role field (`readersPerShard`). With `readPreference = primary` (Redis, MongoDB), the config replicas become standbys, but the extra scaling replicas still serve reads (`replicaReads` only moves `scale.readReplicas`). Consider pinning replicas to 1 for these, or folding it into the field.
- **Coordination**: `scaling.replicas > 1` adds read-serving copies even with `readMode: linearizable` (consensus sets `readReplicas: 0` but `readersPerShard` still adds replicas − 1).
- **KV store / Spanner**: replicas multiply each partition's 3 000 RU / 1 000 WU budget, or Spanner nodes.
- **DDoS shield / LB / DNS / WAF / KMS / secrets manager**: replicas multiply the hourly fee.
- **Prometheus**: storage is billed once, though each HA replica keeps its own copy. Dashboard reads are split across replicas, while the explain text says "replicas add availability, not capacity".
- **RabbitMQ**: the perf comment says a queue lives on one node, but the engine splits load evenly over replicas.
- **Availability**: a `nodeOutage` takes the whole node down regardless of replicas (instance-level failures aren't modelled). Replicas count for availability only in the SPOF design review, so help texts make no failover claims beyond that.
- **Config fields not simulated**:
  - in-memory cache `writePolicy`;
  - NoSQL `capacityMode` and per-copy write work;
  - SQL `isolation`.
  - Help says so only where the field is about replicas/consistency.
- The "+1 replica" quick action on single-writer stores adds a read replica (via `scaling.replicas`); its label could say so.

Next suggested step: decide the engine semantics for the first four follow-ups (most likely: `scaling.replicas` fixed at 1 for single-writer, partitioned-managed and consensus components, with the config field as the only knob — a store/inspector + engine session with a migration for boards that set it), then update the matching help texts and tests.

Files touched: `src/registry/scaling-help.ts` (new), `src/registry/scaling-help.test.ts` (new), all 38 `src/registry/components/*/*.ts`, `src/inspector/panels/scaling-help.ts` (new), `src/inspector/scaling-help.test.tsx` (new), `src/inspector/panels/NodePanel.tsx`, `src/registry/README.md`, `src/inspector/README.md`, `docs/PROGRESS.md`.

## S24 (sample workflow) — Redis, Kafka, RabbitMQ & Kubernetes — 2026-11-02

(Task id S24 is also used by the workspace-space session above; this entry is the messaging sample workflow.)

What changed:

- **One sample workflow, not four.** New registry entry `problem.sample-order-events`, "Sample workflow: Redis, Kafka & RabbitMQ on Kubernetes" (level 3; tags `sample`, `reference-board`, `kafka`, `rabbitmq`, `redis`, `kubernetes`, `messaging`, `event-driven`, `caching`, `work-queue`, `company:doordash`). It uses the S22 sample mechanism: open it with Problems → Tag "sample" (or any of the technology tags) → Start → "Reference solution". One food-order pipeline shows the four roles side by side, because the contrast is the lesson. Splitting them would have meant four near-duplicate boards with the same callers. No UI, engine, rule or schema code changed.
- **Board:** 10 nodes, 10 edges, 6 groups. It reads left to right as a sandwich:
  - customers → API gateway (DMZ);
  - a `cluster` group in the middle row holding every workload (Orders API, order-status projector, notification dispatcher, receipt & push workers — all `compute.kubernetes` with autoscale);
  - a data subnet above (Postgres HA, Redis);
  - a private messaging subnet below (Kafka 3 brokers / 24 partitions / RF 3 / acks=all; RabbitMQ 3 nodes, quorum queue, persistent, publisher confirms, prefetch 20).
- **Patterns shown:**
  - Redis cache-aside for status polls, plus rate-limit counters.
  - API commits to Postgres, then publishes `OrderPlaced` to Kafka (`kafka-wire`).
  - Two Kafka consumer groups: a projector writes the status view into Redis; a dispatcher turns events into jobs on RabbitMQ (`amqp`), which competing workers drain.
  - Kubernetes hosts and scales the stateless workloads and is explicitly not a request hop.
- **Scenario, three flows:**
  - status poll, 24k rps;
  - place order through Kafka → dispatcher → RabbitMQ → workers, 3k rps;
  - 2nd consumer group, projector → Redis, 3k events/s. This flow starts at the consumer: Kafka's lag model already gives every connected group every event, so routing it through Kafka would double-count there.
- **Peak result (generic provider):**
  - p99 is 94 ms for status and 123 ms for orders (rubric: < 150 / < 200 ms).
  - Every node is ≤ 0.6 utilisation.
  - Kafka has no lag in either group, and RabbitMQ has no backlog.
  - Availability ≈ 99.999 %, cost ≈ $28k/month.
  - The design review reports only `rule.single-region-data` and `rule.secrets-in-config` (info). Both are deliberate scope cuts, documented.
- `NOTES.md` beside the entry is the companion. It covers:
  - the main paths;
  - one section per technology (why it's here, what connects with which protocol, key config, trade-offs and limits);
  - a "Not interchangeable" table;
  - known limits.
- `problems/kit.ts`: `STACK.amqp` (additive; internal to the registry folder).

Public APIs added: none. No existing API changed, no saved-format change, no migration.

Tests:

- New `src/app/problems/order-events-sample.test.ts` (8 checks):
  - discoverable by `sample` and by each technology tag;
  - loads in one step with its 3 flows;
  - every edge legal with a valid stack;
  - the four technologies are wired to real producers and consumers with the expected protocols (kafka-wire in, 2 consumer groups out; amqp in, one worker pool out; resp from API + projector);
  - every compute node is Kubernetes inside the cluster group, with no compute → compute edge;
  - flows walk the highlighted paths and cover every node;
  - the peak run holds the SLOs with no broker backlog, both groups loaded and Redis hit rate > 0.9;
  - the review reports exactly the two documented rules;
  - the layout is legible (bands, no overlapping sibling group boxes).
- New `src/registry/problems/order-events-messaging/notes.test.ts` (3 checks): section per technology, every flow id and application protocol named, TCP-only gap documented.
- Count updates 12 → 13 problems (registry size 120 → 121) in `registry.test.ts`, `problems.test.ts` (+ id), `references.test.ts`, `library.test.ts`, `ProblemBrowser.test.tsx` and `e2e/problems.spec.ts`. The generic reference and problem-content suites run on the new entry too.
- Results: 1194 tests pass. `tsc -b`, `eslint .`, `prettier --check src docs e2e` and `vite build` are green (pre-existing chunk-size and dynamic-import warnings only). This ran on a Linux copy (macOS-native `node_modules`). e2e and a browser check were not run (count change only).

Known gaps / follow-ups (not fixed; out of scope):

- **Broker → consumer edges carry only `tcp`.** `compute.kubernetes` (and `compute.app-server`) input ports don't list `kafka-wire`, `amqp` or `tls13`, so TCP is the only protocol shared with `messaging.kafka` / `messaging.rabbitmq` consumer ports, and the edge can't show SASL_SSL/AMQPS. Brokers and consumers share the private zone, so `rule.plaintext-edge` doesn't fire. Fix: add those protocols to the compute input ports (registry change + port tests), then switch these edges to `tcp/tls13/kafka-wire` and `tcp/tls13/amqp`.
- **Kafka consumer parallelism uses the consumer node's replicas**, which for Kubernetes are worker nodes, not pods.
- **A flow that passes through Kafka with op `read`** (a consumer-group fetch) is added to the queue's `servedRps`, so each group's lag is computed against produced + fetched messages. That's why the second group's flow starts at the consumer.
- **Not modelled:** RabbitMQ dead-letter exchange / delayed retry, the outbox, and external e-mail/push providers.

Next suggested step: a small registry session that adds `kafka-wire`, `amqp` and `tls13` to the compute input ports. Then update this sample's broker → consumer edges and its tests, which pin `['tcp']` on purpose so they flag the change.

Files touched: `src/registry/problems/order-events-messaging/{index.ts, NOTES.md, notes.test.ts}` (new), `src/registry/problems/kit.ts`, `src/registry/README.md`, `src/app/problems/order-events-sample.test.ts` (new), `src/app/problems/references.test.ts`, `src/registry/problems/problems.test.ts`, `src/registry/registry.test.ts`, `src/problems/library.test.ts`, `src/problems/ProblemBrowser.test.tsx`, `e2e/problems.spec.ts`, `docs/PROGRESS.md`.

## S25 — Sample workflow: Authentication, authorization & secrets — 2026-11-02

What changed:

- **One sample workflow, not three.** New registry entry `problem.sample-identity-access`, "Sample workflow: Authentication, authorization & secrets" (level 3; tags `sample`, `reference-board`, `security`, `identity`, `authentication`, `authorization`, `oauth2`, `oidc`, `jwt`, `iam`, `secrets`, `kms`, `mtls`, `company:shopify`). It uses the S22 sample mechanism: Problems → Tag "sample" (or any identity tag) → Start → "Reference solution". The lesson is how identity is handed from one piece to the next (auth server → gateway → API → service → IAM → secrets/KMS), so separate boards would have repeated the same gateway and services and hidden the hand-offs. No UI, engine, rule or schema code changed.
- **Board:** 13 nodes, 17 edges, 8 groups, laid out left to right:
  - customers (role `customer`) and support staff (role `support`) → API gateway in the DMZ (`authMode: jwt`, rate limits);
  - an identity subnet on top (auth server: OIDC, MFA required, 15-min JWTs) with its own identity data subnet (users DB), so only the auth server can reach password hashes;
  - a Kubernetes cluster in the middle (Orders API, which authorises user roles and ownership; Payments service, internal, reached only by Orders over mTLS);
  - an app data subnet on the right (Orders DB, private SSE-KMS invoice bucket, Payments DB);
  - managed security services at the bottom (IAM/STS with least privilege, secrets manager with 30-day rotation and a 5-min client cache, customer-managed KMS).
  - Every edge is TLS or mTLS. Security-group ingress rules are set per subnet after `build()` (as in S23), and every zone crossing evaluates to "allow".
- **Scenario, 7 flows at ≈ 20k rps peak:** sign-in and refresh (the only paths through the auth server), customer order reads, checkout (Orders → Payments over mTLS), support lookup + invoice, workload credential refresh (Orders → STS → secrets manager) and Payments' KMS data-key unwrap. The last two start at the workload and run at a token rate.
- **Peak result (generic provider):**
  - p99 is ≈ 95 ms for order reads, ≈ 163 ms for checkout and ≈ 122 ms for sign-in (rubric: < 150 / < 300 / < 400 ms).
  - Every node is < 0.6 utilisation, with no engine findings. Availability ≈ 100 %, cost ≈ $27k/month.
  - The design review reports only `rule.single-region-data` and, after a run, `rule.no-cache-hot-read` on the Orders DB. Both are deliberate scope cuts and documented. No security-rule findings.
  - The attack events behave as intended:
    - credential stuffing: rate limit blocks 70 %, and MFA means no takeovers;
    - exfiltration of the Payments DB: denied by least-privilege IAM;
    - MITM: stopped by TLS.
- `NOTES.md` beside the entry is the companion. It covers:
  - authentication vs authorization;
  - the user and service identity paths step by step;
  - a user roles vs workload roles table;
  - why each component is there;
  - a connections table: initiator → target, protocol, purpose, boundary / security group;
  - the scenario and attacks to try, and use cases;
  - known limits.
  - It states explicitly that the vault is not a general database, that IAM does not replace end-user authorization, and that the auth server is not on API request paths (JWTs are verified locally with cached JWKS).

Public APIs added: none. No existing API changed, no saved-format change, no migration. `kit.ts` is unchanged.

Tests:

- New `src/app/problems/identity-access-sample.test.ts` (13 checks):
  - discoverable by `sample` and each identity tag;
  - loads in one step with its 7 flows;
  - every edge is legal, encrypted and sync, and every server-side edge has a timeout;
  - authentication wiring: auth server reached only via the gateway, users DB only via the auth server, effective `jwt` / MFA `required`, and data flows never touch the auth server;
  - authorization: two role populations, mTLS on gateway → Orders and Orders → Payments, each data store reached only by its owner;
  - secrets wiring: IAM, secrets and KMS callers; no outgoing edges from them; least privilege, rotation, customer-managed key; no secret-looking strings;
  - zones and security groups: exact crossing list, all "allow", nothing open to 0.0.0.0/0, internet only on 443;
  - flows cover every node;
  - peak SLOs, with auth load = sign-in + refresh only;
  - review = the two documented rules;
  - removing mTLS fires `rule.missing-service-auth`; removing the vault gives `rule.secrets-in-config` info; a config password gives error;
  - attack events with and without MFA / least privilege;
  - layout bands and non-overlapping sibling groups.
- New `src/registry/problems/identity-access/notes.test.ts` (3 checks): required sections and the three "do not imply" statements; every flow id, node name and protocol named; modelling gaps recorded.
- Count updates 13 → 14 problems (registry size 121 → 122) in `registry.test.ts`, `problems.test.ts` (+ id), `references.test.ts`, `library.test.ts`, `ProblemBrowser.test.tsx` and `e2e/problems.spec.ts`. The generic reference and problem-content suites run on the new entry too.
- Results: 1218 tests pass. `tsc -b`, `eslint .`, `prettier --check src docs e2e` and `vite build` are green (pre-existing chunk-size and dynamic-import warnings only). This ran on a Linux copy (macOS-native `node_modules`). e2e and a browser check were not run (count change only).

Known gaps / follow-ups (not fixed; out of scope):

- **`rule.secrets-in-config` false positive:** it flags any non-empty string config field whose key contains `token` or `password`, so the auth server's own `tokenFormat: 'jwt'` and `passwordHash: 'argon2id'` trip it as "Secret stored in config" (error). The sample leaves both at their defaults (the same values) and a test asserts the effective values. Fix: skip enum-typed schema fields, or match on values rather than key names (small rule change + test).
- **Roles and permissions are not modelled:** no field for JWT claims, per-route or per-object policies, IAM policy documents or mTLS allow-lists, and the engine never returns 403. They live in labels, hints and NOTES.md. `leastPrivilege` is one board-wide switch.
- **Managed services have no out ports.** The model can't draw:
  - secrets-manager rotation updating the DB password;
  - secrets manager or bucket → KMS (encryption at rest);
  - policy evaluation inside managed services;
  - audit logs.
    Postgres has no at-rest-encryption / KMS-key field.
- One gateway → auth edge stands for both the forwarded OIDC routes and the cached JWKS fetch. `flow_secret` steps IAM → secrets manager without an edge (the pod calls both).
- One region; no cache in front of the Orders DB.

Next suggested step: fix the `rule.secrets-in-config` key-name false positive (narrow rule change + tests), then consider an authorization-policy field (per edge or node) that a rule and the exfiltration attack could read, so user roles and service allow-lists become data instead of labels.

Files touched: `src/registry/problems/identity-access/{index.ts, NOTES.md, notes.test.ts}` (new), `src/app/problems/identity-access-sample.test.ts` (new), `src/registry/README.md`, `src/registry/registry.test.ts`, `src/registry/problems/problems.test.ts`, `src/app/problems/references.test.ts`, `src/problems/library.test.ts`, `src/problems/ProblemBrowser.test.tsx`, `e2e/problems.spec.ts`, `docs/PROGRESS.md`.

---

## M01 — Monorepo and shared platform — 2026-11-06

Status: done
No feature changes. SysDraw behaves the same; its files moved and its generic kits now come from `packages/platform`.

**Layout**

- pnpm workspace (`pnpm-workspace.yaml`):
  - `apps/sysdraw` holds everything that used to be at the root: `src`, `tests`, `e2e`, configs, and `docs/` except `JAVALAB-SPEC.md`, which stays in root `docs/`.
  - `apps/host`
  - `packages/platform` (`@repo/platform`)
- Shared dev tooling is in the root `package.json`. Root scripts are `dev` (host), and `build`/`test`/`lint`/`e2e` (all run `pnpm -r`).
- Root `CLAUDE.md` = the spec's root Context Pack. `apps/sysdraw/CLAUDE.md` = the old Context Pack, verbatim.

**Platform** (`packages/platform/README.md`)

- Generic code moved out of SysDraw (git history kept where whole files moved):
  - validation (`safeParseReadable`…);
  - migration runner;
  - registry kit (`createRegistryKit`: define/discover/index);
  - command bus/undo (`executeCommand`, `undoStep`, `redoStep`);
  - workspace projects/tabs kit (`createWorkspaceKit`);
  - storage adapters (Dexie, memory);
  - mode framework (`defineMode`, mode registry/store);
  - problem filters/facets;
  - progress tracking;
  - UI kit (`Dialog`, `ErrorBoundary`, theme, `uiClasses`).
- SysDraw modules keep every public API: they bind the kits to SysDraw types and re-export them.
- Two public entries:
  - `@repo/platform` is React-free, because SysDraw's engine worker imports it through core/registry.
  - `@repo/platform/ui` is the React UI kit.
  - This deviates from the root rule "only via packages/platform/src/index.ts". A single barrel pulled `.tsx` files into the worker and broke the simulation in `pnpm dev` (React Refresh code touches `window`). Builds tree-shake it, so only dev broke.
- New:
  - `Board.kind` support: `BOARD_KINDS` (`system`/`code`), `withDefaultBoardKind`.
  - Link store and types: `LinkSchema` and `SeedInputSchema` as in the spec; `createLinkStore` (load/add/remove/forNode/forBoard); memory storage.
  - Dexie schema v2 adds a `links` table (existing tables untouched). Nothing creates links yet.

**SysDraw changes**

- `Board.kind: 'system'` (Zod default) plus core migration v1→v2. It sets `kind` on `boards[]`; `CURRENT_SCHEMA_VERSION` is now 2. On first load after the update, stored boards are backed up and rewritten as v2 (status `upgraded`); graph, layout and names are unchanged.
- The IndexedDB name stays `sysdraw`, so existing local data loads at `/sysdraw` on the same origin.
- `src/app/mount.tsx`: `mount(el) → Promise<unmount>`, exported as `@repo/sysdraw/mount`. `main.tsx` is the standalone entry that calls it.
- `index.css` adds `@source` for SysDraw's `src` and the platform. Without them, the host build (a different Vite root) misses Tailwind classes.
- Lint:
  - `CROSS_PACKAGE_RESTRICTIONS`: the platform only via `@repo/platform` or `@repo/platform/ui`; no other app.
  - `@repo/platform/ui` is banned in `engine`/`core`.
  - The platform's own lint bans app imports, and React outside `src/ui`.

**Host** (`apps/host`)

- Plain TS, no framework. `/` and unknown paths redirect to `/sysdraw`.
- `/sysdraw` lazy-imports `@repo/sysdraw/mount`. `/javalab` shows "JavaLab — coming soon".
- `app-alias.ts` resolves each app's `@/` alias per importer, for both the main and worker bundles.
- The host's tsconfig maps `@repo/sysdraw/mount` to a `.d.ts`, so the host doesn't typecheck SysDraw's sources under its own config.

Public APIs added/changed:

- Changed: none of SysDraw's module APIs. Additive only: `Board.kind`; `MIGRATIONS` has 2 steps; the persistence Dexie adapter also implements `LinkStorage`; `ErrorBoundary` is now a function component wrapping the platform class.
- New: everything in `@repo/platform`; `@repo/sysdraw/mount`.

Tests:

- platform: 16 (kits, links, Dexie incl. v1→v2 table upgrade).
- sysdraw: 1222. This counts old tests (1218), minus the Dexie basic test that moved to platform, plus:
  - 3 v1→v2 migration tests;
  - 1 "pre-monorepo v1 workspace loads unchanged" session test;
  - 1 boundary-lint test.
- 6 old tests were updated because they hard-coded v1 as current: expected `applied` lists, "reads up to v2", stored version.
- host: 3 (routes, coming-soon page).
- e2e:
  - SysDraw's 17 standalone tests pass.
  - New `apps/host/e2e/smoke.spec.ts` (2 tests) opens `/sysdraw`, saves a board, rewrites IndexedDB to the pre-M01 format (v1, no `kind`), reloads, and checks the board, its nodes and their positions are unchanged and stored as v2/`system`. It also checks the `/` redirect and `/javalab`.
- `pnpm -r test`, `pnpm -r build`, `pnpm -r lint` and Prettier are green. Pre-existing chunk-size and dynamic-import build warnings remain.
- `pnpm dev` checked in a browser: `/sysdraw` styled, simulation reaches done, no console errors; `/javalab` placeholder shown.

Known gaps / follow-ups:

- The workspace **Zustand store** (`store/workspace-store.ts`) stays in SysDraw. It is glue between the platform ops and SysDraw's single board store, snapshots and imports. Generalise it (an editor adapter: load/history/subscribe) when JavaLab needs its own (J01–J03).
- Also still in SysDraw:
  - the save-file format, autosave and session (`format: 'sysdraw'`);
  - `modes/ui/Dialog.tsx`, a second dialog similar to the platform `Dialog`;
  - the S21 UI-prefs store.
- SysDraw's workspace schema accepts only `kind: 'system'` boards. Before JavaLab writes `code` boards into the shared database, SysDraw must skip or ignore them on load (B01 or J0x).
- The host's pre-paint theme script reads `sysdraw.ui`.
- Host navigation between apps is a full page load (no SPA router). This keeps one app mounted per page.

Next suggested session: J01 (JavaLab scaffold in `apps/javalab`, mounted by the host at `/javalab`) or M02.

Files touched:

- Root:
  - `package.json` (new root), `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `CLAUDE.md` (renamed from `CLAUDE.MD`), `README.md` (new), `.prettierignore`, `.claude/launch.json`
  - all files moved into `apps/sysdraw/` with `git mv`
- `apps/sysdraw`:
  - config: `CLAUDE.md`, `README.md`, `package.json`, `eslint.config.js`
  - docs: `docs/{ARCHITECTURE,PROGRESS}.md`
  - `src/app/{mount.tsx (new), main.tsx, index.css, README.md, ui/Dialog.tsx, ui/theme.ts, layout/ErrorBoundary.tsx}`
  - `src/core/{validation.ts, schemas/workspace.ts, fixtures/sample-workspace.ts, README.md, migrations/{index,types,v1-to-v2 (new),migrations.test}.ts}`
  - `src/registry/{define,discover,catalog}.ts, README.md`
  - `src/store/{board-store,commands,workspace}.ts, README.md`
  - `src/persistence/{index,session}.ts, {session,save-file,dexie-cycle (new)}.test.ts, README.md`
  - `src/modes/{define,registry,types,mode-store,progress}.ts, ui/styles.ts, README.md`
  - `src/problems/library.ts, README.md`
  - `tests/boundaries.test.ts`
- `apps/host` (new): `package.json`, `index.html`, `vite.config.ts`, `app-alias.ts`, `tsconfig.json`, `eslint.config.js`, `playwright.config.ts`, `src/{main,routes,apps,coming-soon,routes.test,coming-soon.test}.ts`, `src/{sysdraw-mount.d.ts,vite-env.d.ts}`, `e2e/smoke.spec.ts`
- `packages/platform` (new): `package.json`, `README.md`, `tsconfig.json`, `vitest.config.ts`, `eslint.config.js`, `src/{index.ts, test-setup.ts, kits.test.ts}`, and `src/{validation,migrations,registry,commands,workspace,persistence,links,modes,problems,progress,ui}/`. Moved in from SysDraw: validation, dexie-adapter (+test), progress, Dialog, ErrorBoundary.

## M02 — Microservice pattern components and behaviors — 2026-11-06

Status: done

**Components (12, all with full docs, security notes and scaling help)**

- New category `microservices` (core `CATEGORIES`, palette order after messaging), folder `registry/components/microservices/`:
  - `saga-orchestrator`, `saga-choreography`, `outbox-relay`, `cqrs-command`, `service-registry`, `config-server`, `bff`, `strangler-facade`, `sidecar`.
- In their storage categories, so the engine treats them as data stores / queues:
  - `database.event-store`, `database.read-model`, `messaging.dead-letter-queue`.
- Spring Cloud / Resilience4j (and Axon, Debezium, Temporal…) equivalents are named in each entry's `docs.howItWorks` ("Java: …"). Cloud `providerNames` only where all three clouds have a product: orchestrator (Step Functions / Workflows / Durable Functions), choreography bus (EventBridge / Eventarc / Event Grid), DLQ.

**Behaviors (12 files in `engine/behaviors/`, formulas in each header and in ENGINE.md → Microservice patterns)**

- `sagaOrchestrator`, `sagaChoreography` (`lib/saga.ts`): steps in order; fail at k ⇒ compensations k−1..1 call the same services again. Orchestrator is on the caller's path, choreography async. Explicit paths: the chain after the node is flattened into its own steps on its own edges.
- `outboxRelay`: off the request path; polling work S + 5 ms ÷ batch, delay interval/2 + Wq + S; log tailing.
- `projection` (read model; writes are async) with staleness; `cqrsCommand` explain; `eventStore` replay cost with snapshots.
- `discovery`, `configServer`: only client-cache misses reach them; stale window / propagation delay.
- `bff` (round trips saved), `strangler` (legacy vs migrated split by `migratedShare`, legacy found by `legacyLabel`), `sidecar` (+ configPerf for mTLS/telemetry), `deadLetter` (failed share only, async, depth grows).

**Edge settings (core `EdgeConfig`, additive, no migration)**

- `bulkheadMaxConcurrent`: Erlang B rejection P_B = ErlangB(K, attempts × T̄ ÷ 1000), part of the evaluate fixed point; rejected calls never reach the target; edge `errorRate` includes them; explain `bulkhead`.
- `idempotencyKey`: retried writes after timeouts ⇒ duplicates ≈ min(retried writes, timed-out write attempts) in explain `idempotency`.
- Inspector field labels/help in `EdgePanel` (advanced).

Public APIs added/changed:

- Engine (internal behavior contract, additive): `Behavior.inbound?(node, op, options) → Inbound { share?, async? }`; `RouteRestContext.model`; route `inboundOf`, `withInbound`; evaluate `bulkheadRejection(k, erlangs)`, `Evaluation.bulkheadReject`, `EdgeAttempts.busyMs | writeW | writeFirst | writeTimedOut`. No `engine/index.ts` change.
- Core: `CATEGORIES` + `'microservices'`; `EdgeConfigSchema.bulkheadMaxConcurrent?`, `.idempotencyKey?`.
- **Behavior change (bug fix):** `evaluate` no longer stops after the first pass, and also waits for edge attempts to settle. Before, timeout-driven retry load was computed from empty stats and never reached its fixed point (ENGINE.md already promised λ × A). Boards with tight timeouts + retries now show the retry load (and can show a retry storm). All existing tests still pass unchanged.

Registry entries added: the 12 component ids above (registry now 134 entries; generic components 48).

Tests: 18 added in `src/engine/microservices.test.ts` (hand-computed: saga 3 steps p = 0.1 ⇒ 1171/981/810 calls; outbox off-path latency equality; event-store 3.5 / 2.225 ms; discovery 10 lookups/s; DLQ 10 msg/s and 600 parked; strangler 700/150/150; sidecar 0.483 ms; ErlangB(5,5) = 0.28487 and the bulkhead fixed point; duplicate writes formula). Updated: `registry.test.ts` (ids, counts), `engine.test.ts` (behavior list). sysdraw 1264, platform 16, host 3 — all passing; `tsc -b`, `eslint .`, Prettier and `vite build` (sysdraw, host) green.

Known gaps / follow-ups:

- No parallel fan-out in the routing `Expr` (BFF, scatter calls add up); a `par` node with max-of-distributions would fix it.
- Bulkhead shows rejections and target protection, but caller threads held by slow calls are not modelled, so its main benefit (caller stays healthy) is explained, not simulated.
- Saga business failures are independent of infrastructure errors; step timeouts (`stepTimeoutMs`) are not simulated.
- Choreography and orchestrator step order = connection order on the canvas; strangler splitting applies to inferred flows only.
- No sample/problem boards or review rules use the new components yet (rules for non-idempotent retried writes, missing DLQ, etc. are M04).
- Not checked in a browser this session (palette section, inspector fields render from the registry and schema; covered by unit tests only).
- This session ran tests in a Linux VM using Linux native bindings from a scratch folder; run `pnpm -r test` once on the Mac to confirm.

Next suggested session: M03 (transaction and consistency timeline), or J01.

Files touched:

- `src/core/schemas/{common,graph}.ts`
- `src/canvas/palette-model.ts`, `src/inspector/panels/EdgePanel.tsx`
- `src/engine/{simulate.ts, README.md, engine.test.ts, microservices.test.ts (new)}`, `src/engine/model/{evaluate,route}.ts`, `src/engine/behaviors/{types,index}.ts`
- `src/engine/behaviors/{sagaOrchestrator,sagaChoreography,outboxRelay,projection,cqrsCommand,eventStore,discovery,configServer,bff,strangler,sidecar,deadLetter}.ts`, `behaviors/lib/saga.ts` (new)
- `src/registry/components/microservices/*.ts` (9 new), `components/database/{event-store,read-model}.ts`, `components/messaging/dead-letter-queue.ts` (new)
- `src/registry/{README.md, registry.test.ts}`
- `docs/{ENGINE,DATA-MODEL,PROGRESS}.md`

## M03 — Transaction and consistency timeline — 2026-11-06

Status: done

**What it does.** Each simulation run now returns one timeline per business flow that runs a saga (orchestrated or choreographed) or writes through a transactional outbox (`SimResult.transactions`). The metrics drawer shows it as a swimlane chart under "Failures over time": the saga steps one after another; when step N fails, the failed step in red and the compensations of steps N−1..1 in reverse; event deliveries for choreography; outbox relay delay → broker → consumers; the read-model (CQRS) update and the stale-read window from the commit to that update; and the duplicate delivery from the at-least-once outbox (ignored with an idempotency key on the consumer edge, applied twice without one). Every bar opens its formula; "Show as list" is the table view.

- Chaos event **"Saga step fails"** (`sagaStepFailure { nodeId, step }`): picks the run the timeline opens on. It can be added in the chaos editor or straight from the panel ("Add chaos event: fail step N" / "Remove chaos event").
- Done-when check: a 4-step order saga (orders → inventory → shipping → payments) with payments failing shows the 3 compensations shipping, inventory, orders in that order, back to back, each as long as its forward step (engine test + UI test).
- Times are the steady-state run's means (Wq + S, network per edge), so the timeline is deterministic and matches the node and edge explains. Formulas: docs/ENGINE.md → Transaction and consistency timeline.

Public APIs added/changed (all additive):

- Core: `ChaosEventSchema` kind `sagaStepFailure` (`CHAOS_EVENT_KINDS` now 16); `TXN_SPAN_KINDS`, `TxnSpanKindSchema`, `TxnSpanSchema`, `TxnRunSchema`, `TXN_OUTCOMES`, `TransactionTimelineSchema` (+ types); `SimResult.transactions?`. No migration (optional field, new union member).
- Engine: `buildTransactions(ctx: TxnContext)`; `simulate` fills `transactions`; `eventLabel` handles the new kind; the tick loop treats it as a no-op.
- Store: re-exports `TXN_SPAN_KINDS`, `TransactionTimeline`, `TxnRun`, `TxnSpan`, `TxnSpanKind`.
- Metrics-ui: `<TransactionsPanel />` (mounted in `MetricsDrawer`); helpers `TXN_KIND_META`, `niceStep`, `axisTicks`, `axisEnd`, `laneRows`, `spansInOrder`, `runLabel`, `kindsIn`, `withSagaFailure`; `ChaosParam.key` + `'step'`; `CHAOS_KIND_META.sagaStepFailure`.

Registry entries added: none.

Tests: 16 added — `src/engine/txn/transactions.test.ts` (9: happy path, payment fails ⇒ 3 compensations in reverse, step clamp, retry note, choreography deliveries, outbox → broker → projection with stale window, idempotent redelivery + log tailing, outbox inside a saga step, no transactions without saga/outbox) and `src/metrics-ui/transactions.test.tsx` (7: axis, lanes, labels, event edit, panel compensation order + chaos-event add, open on event run + remove, hidden without data). Updated `schemas.test.ts` (16 kinds). sysdraw 1280, platform 16, host 3 — all passing; `tsc -b`, `eslint .`, Prettier and `vite build` (sysdraw, host) green.

Known gaps / follow-ups:

- The "saga step fails" event does not change load in the per-tick timeline (business failures are modelled by the saga's `stepFailureRate` in the steady state). Forcing step N to fail during the window would need a per-step failure override in `sagaExpr`.
- Mean times only (no p99 timeline); parallel saga steps are not modelled (steps are sequential, as in M02).
- Outbox events are drawn for forward steps only, not for compensations; consumers of consumers are not followed (one hop after the broker).
- The duplicate span shows the possible redelivery, not its probability; retries on saga step edges are a note, not a span.
- Step order for an inferred flow = the saga node's edges in graph order (same as M02).
- Not checked in a browser this session (covered by unit/UI tests). Tests ran in a Linux VM copy with Linux native bindings; run `pnpm -r test` once on the Mac to confirm.

Next suggested session: M04 (microservice problems + anti-pattern rules), or J01.

Files touched:

- `src/core/schemas/{scenario,result,schemas.test}.ts`
- `src/engine/{simulate.ts, index.ts, README.md}`, `src/engine/chaos/{events,timeline}.ts`, `src/engine/txn/{transactions,transactions.test}.ts` (new)
- `src/store/index.ts`
- `src/metrics-ui/{MetricsDrawer.tsx, chaos.ts, index.ts, README.md}`, `src/metrics-ui/{TransactionsPanel.tsx, transactions.ts, transactions.test.tsx}` (new)
- `docs/{ENGINE,DATA-MODEL,PROGRESS}.md`

## M04 — Microservice problems and anti-pattern rules — 2026-11-06

Status: done

**Rules (7, registry `rules/`, all tagged `microservices`).** Each has a failing and a passing fixture.

| Rule                                 | Flags                                                                                                                                                                                                                                                                                           | Severity                               | One-click fix                                                         |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- | --------------------------------------------------------------------- |
| `rule.shared-database`               | A database used directly by ≥ 2 services. Callers whose labels share a first word count as one service. Workers fed only by queues, jobs with no callers, outbox relays and read models are exempt.                                                                                             | warning                                | —                                                                     |
| `rule.distributed-monolith`          | ≥ 4 services in one chain of sync calls (longest chain per root). Message gives 0.999ⁿ availability.                                                                                                                                                                                            | warning, error at ≥ 6                  | —                                                                     |
| `rule.chatty-services`               | ≥ 6 sync service→service calls reachable from an entry service (one called by a client, gateway or LB). With a result, the message adds measured calls per request (Σ edge rps ÷ entry rps).                                                                                                    | warning                                | —                                                                     |
| `rule.no-dlq-on-consumer`            | A service consuming a queue/topic with no dead-letter queue on the consumer or the broker                                                                                                                                                                                                       | warning                                | adds a DLQ from the consumer                                          |
| `rule.non-idempotent-retried-writes` | A sync edge with `retries` > 0 and no `idempotencyKey` (M02 edge setting), unless the scenario shows the target only reads                                                                                                                                                                      | warning; error for payment-like labels | sets `idempotencyKey`                                                 |
| `rule.missing-timeouts`              | (1) No timeout on a sync call through a microservice component (saga → step, BFF, strangler). Plain compute → compute calls stay with `rule.no-timeout-sync-call`. (2) Inverted timeouts: timeout × attempts ≥ what the caller waits (caller edge timeout, else the caller node's `timeoutMs`). | warning                                | 1 s or 3 × p99; for inverted, 80 % of the caller's budget per attempt |
| `rule.cyclic-service-dependencies`   | Cycles of sync service→service calls (Tarjan SCC), one finding per cycle                                                                                                                                                                                                                        | error                                  | —                                                                     |

"Service" = `compute`, or a `microservices` component that runs logic: saga orchestrator/choreography, CQRS command, BFF, strangler, outbox relay. Discovery, config server and sidecar are excluded.

**Problems (4, tag `microservices`, 2 debug variants each).** References are on Kubernetes workloads with database-per-service.

- `problem.order-saga` (level 4)
  - Reference: orders → saga orchestrator → inventory / payments / shipping. Steps have a 500 ms timeout, 2 retries with exp backoff, an idempotency key and a breaker. Order status is cached in Redis; the event stream feeds a notifier with a DLQ.
  - Variants: payment retries without a key; payments calls orders back (cycle).
- `problem.food-delivery` (level 4)
  - Reference: short sync order path (orders → pricing quote → commit → publish). Dispatch and the restaurant notifier react to events, each with a DLQ. Courier locations are in a Redis GEO index.
  - Variants: events made into a sync chain orders → pricing → dispatch → notifier (distributed monolith); DLQ swapped for a plain queue.
- `problem.payments-outbox` (level 4)
  - Reference: Payments API with idempotency keys and a card-network adapter (2 s × 2 attempts inside a 5 s budget, key, breaker). Payment and outbox are written in one Postgres transaction; a log-tailing relay publishes to Kafka. Ledger and webhook consumers are idempotent (`idempotencyKey` on the consumer edges), with a DLQ.
  - Variants: PSP retry without a key; PSP timeout 10 s (inverted).
- `problem.monolith-strangler` (level 3)
  - Reference: gateway → strangler facade → monolith (legacy DB + Redis) or the new Catalog service (own DB + cache). CDC carries data from the legacy DB to the Catalog DB: relay → Kafka → sync consumer with a DLQ.
  - Variants: catalog reads the legacy DB (shared database); facade → monolith with no timeout.
- Simulated on their presets, all four keep every node < 85 %, flow errors at 0 and availability ≥ the rubric. Measured p99 vs target:
  - saga: place 229 / 300 ms, status 94 / 150 ms
  - food: place 142 / 250 ms, menus 94 / 150 ms
  - payments: pay 159 / 300 ms, status 95 / 150 ms
  - strangler: catalog 95 / 150 ms, legacy 80 / 200 ms

Every M04 rule, every rubric rule and every generic design rule reports nothing on the four references, except `single-region-data`, which is not in their rubrics. The saga and outbox references feed the M03 transaction timeline.

**Small changes to existing registry data and rules (additive, registry module only):**

- `database.postgres`: new out port `changes` (postgres-wire / tls13 / tcp: logical replication / CDC). Before this, the M02 outbox relay could not be connected from Postgres by hand (`checkConnection` failed).
- `rule.queue-without-consumer` skips dead-letter queues. They used to be flagged as "nothing consumes".
- `rule.no-idempotency-payments` also accepts an incoming edge with `idempotencyKey: true` (the M02 setting).
- `design-tools.isBalancerDef` counts strangler facades as balancers (it is a routing proxy), so `no-lb-before-replicas` stays quiet behind one.

Public APIs added/changed: registry-internal helpers `isServiceDef`, `isDeadLetterDef`, `syncServiceEdges`, `serviceKey` in `design-tools.ts` (not exported from index.ts). No module's index.ts changed. No schema change, no migration.

Registry entries added: the 7 rules + 4 problems above (registry 134 → 145 entries; 35 rules; 18 problems).

Tests:

- 100 added (1380 in sysdraw; platform 16, host 3, all passing):
  - `registry/rules/microservice-rules.test.ts` (26): fixtures, fixes, worker/relay exemptions, chain severity, measured chattiness, inverted-timeout fix 1200 ms, DLQ / payments / strangler interactions with S19 rules.
  - `app/problems/microservice-problems.test.ts` (11).
  - Per-problem cases in the existing `problems.test.ts`, `references.test.ts` and `modes/debug.test.ts`. The 8 new variants are drawable, broken, and healthy again once restored.
- Count updates in `registry.test.ts`, `problems.test.ts`, `references.test.ts`, `library.test.ts`, `ProblemBrowser.test.tsx`, `review.test.ts`.
- `tsc -b`, `eslint .` and `pnpm -r build` are green. Prettier is clean on every touched file; `prettier --check` still flags the untouched `docs/SPEC.MD`, which was already like that.

Known gaps / follow-ups:

- **The new rules find real gaps on four sample boards.** Their tests now list these findings explicitly instead of failing:
  - S22 storefront: 3 × shared-database (storefront + checkout share carts, Postgres, Elasticsearch), 2 × no-dlq.
  - S23 portal: shared-database on patient records, on both the broken and the corrected board. NOTES.md still says 22 findings; the review now gives 23.
  - S24: 3 × no-dlq.
  - S25: Orders → Payments retries 2 × 1.5 s with no idempotency key, and that outlives the gateway's 3 s.
  - A content session should fix these boards and their NOTES.md, then tighten the tests again.
- Library boards flagged in the Review panel (no tests pin these): no-dlq on chat, Instagram, news feed, notifications, payments, Uber, YouTube; shared-database on YouTube.
- **Chattiness is structural.** The model has no "calls per request" on an edge, so N fine-grained calls to the same service cannot be drawn or simulated. An additive `EdgeConfig.callsPerRequest` (engine multiplies load and latency) would make it measurable, with a matching debug variant. There is no chatty debug variant today.
- `shared-database` decides ownership from labels (first word) and from the worker heuristic. A real `ownerService` field would be more exact.
- Explicit flow paths: a hop with no edge from a cache (Redis) to a service gave flow errors (seen while authoring payments: `idem → psp`). The reference avoids it by ordering the path `psp → idem`. This is worth checking in the engine.
- Strangler splitting only applies to inferred flows (M02 gap). The strangler preset uses explicit paths whose shares are the routing split.
- Not checked in a browser. Tests ran in a Linux VM copy with Linux native bindings; run `pnpm -r test` once on the Mac to confirm.

Next suggested session: a content session to apply the M04 rules to the S22–S25 samples (DLQs, database ownership, the S25 retry budget), or J01.

Files touched:

- `src/registry/rules/{shared-database, distributed-monolith, chatty-services, no-dlq-on-consumer, non-idempotent-retried-writes, missing-timeouts, cyclic-service-dependencies, microservice-rules.test}.ts` (new)
- `src/registry/rules/{queue-without-consumer, no-idempotency-payments}.ts`
- `src/registry/design-tools.ts`, `src/registry/components/database/postgres.ts`, `src/registry/README.md`
- `src/registry/problems/{order-saga, food-delivery, payments-outbox, monolith-strangler}/index.ts` (new)
- `src/registry/{registry.test.ts, problems/problems.test.ts}`
- `src/app/problems/microservice-problems.test.ts` (new); `src/app/problems/{references, sample-board, antipattern-board, order-events-sample, identity-access-sample}.test.ts`
- `src/problems/{library.test.ts, ProblemBrowser.test.tsx}`, `src/engine/review/review.test.ts`
- `docs/PROGRESS.md`

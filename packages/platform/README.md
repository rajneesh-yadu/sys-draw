# @repo/platform

Shared, app-agnostic building blocks for every app in the monorepo (SysDraw, later JavaLab). Built in M01 by moving SysDraw's generic code here with no behaviour change; SysDraw binds each kit to its own types.

- **Depends on:** no app. Only `zod`, `immer`, `zustand`, `dexie`, and (UI kit only) `react` and `lucide-react`.
- **Public API:** `@repo/platform` = `src/index.ts`, which is React-free so pure code (web workers) can import it. `@repo/platform/ui` = `src/ui/index.ts`, the React UI kit. Nothing else is importable; lint enforces this in every package.

## Modules (src/)

| Folder        | What                                                                                                                                                                                                                                                                                                                                    |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `validation`  | `safeParseReadable`, `parseOrThrow`, `ValidationError`, `formatIssues` (Zod → `"path[0].x: message"`)                                                                                                                                                                                                                                   |
| `registry`    | Registry kit: `createRegistryKit({ kind: schema, … })` → `define(kind, input)` (bind as `defineX`), `kindOf`, `discover(import.meta.glob groups)`, `index(…)` (get/require/list); `RegistryEntryError`, `RegistryLoadError`, `deepFreeze`                                                                                               |
| `migrations`  | `runMigrations(doc, chain, { target?, appName? })`, `assertChain`, `getSchemaVersion`, `Migration`, `RawDoc`, `MigrationError`                                                                                                                                                                                                          |
| `commands`    | Command bus + undo over Immer patches: `executeCommand(doc, apply, label)`, `pushHistory`, `undoStep`, `redoStep`, `CommandError`, `HistoryEntry`, `DispatchResult`                                                                                                                                                                     |
| `workspace`   | Board kinds (`BOARD_KINDS` `system`/`code`, `BoardKindSchema`, `BOARD_KIND_APP`, `withDefaultBoardKind`), and the projects/tabs kit `createWorkspaceKit({ blankBoard, emptyLayout, defaultSettings })` → create/rename/duplicate/delete/move for projects and boards, `normalizeWorkspace`; `uniqueName`, `cleanName`, `WorkspaceError` |
| `persistence` | `StorageAdapter` (+ `createMemoryAdapter`), `createDexieAdapter(name = 'sysdraw', { scope? })`: tables `meta`, `boards`, `backups`, `links` (Dexie v2). One database per origin, shared by every app on the host; `scope` (J01) gives an app its own workspace in it (JavaLab: `'javalab'`), unscoped = SysDraw                         |
| `links`       | Cross-app links: `LinkSchema`, `SeedInputSchema` (spec contract), `createLinkStore(storage)` (load/add/remove/forNode/forBoard), `createMemoryLinkStorage`. Empty in M01; the bridge (B01) creates links                                                                                                                                |
| `modes`       | Mode framework: `ModeController<State, Context, Id>`, `defineMode`, `createModeRegistryOf(import.meta.glob)`, `createModeStoreOf` (session + `act`), `ModeAction`, `ModeSubject` (`SUBJECT_KINDS`: problem, lesson, pattern, quiz, debug — J20)                                                                                         |
| `problems`    | Problem library logic over `ProblemLike` (level, title, `company:<id>` tags, docs, requirements): `filterProblems`, `matchesFilter`, `problemFacets`, `sortProblems`, `companyLabel`, `LEVEL_LABELS`                                                                                                                                    |
| `progress`    | Versioned local progress: `createProgressStore(storage)`, `browserProgressStorage(key)`, `memoryProgressStorage`, `progressSummary`, `formatDuration`                                                                                                                                                                                   |
| `ui` (`/ui`)  | UI kit: `Dialog`, `ErrorBoundary` (`app` = log prefix), `ErrorFallback`, theme (`useThemePreference`, `resolveTheme`, `applyTheme`, `THEME_LABEL`), `uiClasses` (button, primary, field, sectionTitle, banner…)                                                                                                                         |

## Rules

- Never import an app (`@repo/*`, an app's `@/` alias, paths into `apps/`). Lint fails if you do.
- Only `src/ui` may use React. The main entry must stay safe inside web workers.
- Saved-format changes belong to the app that owns the format. The platform only runs migration chains.
- Tests: `pnpm --filter @repo/platform test`. Each app's suites also exercise the kits through its bindings.

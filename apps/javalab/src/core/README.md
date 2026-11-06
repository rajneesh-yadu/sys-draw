# core

Zod schemas and types (docs/DATA-MODEL.md), the saved-format migration chain, and the code-board
workspace (the platform projects/tabs kit bound to `CodeBoard`). Pure TS: no React, no I/O.

- **Depends on:** platform.
- **Public API:** `index.ts` only.
  - Schemas: `SourceFileSchema`, `SourceFilesSchema`, `FqnSchema`, `CodeBoardSchema`,
    `DiagramLayoutSchema`, `WorkspaceDocSchema`, `SettingsSchema`, `ProjectSchema`,
    `JAVA_VERSIONS`, `MODE_IDS`; CodeModel (`CodeModelSchema`, `TypeModelSchema`,
    `RelationSchema`, `RangeSchema`, `DiagnosticSchema`); execution (`TraceSchema`, `StepSchema`,
    `FrameSchema`, `HeapObjectSchema`, `ValueSchema`, `ThreadStateSchema`, `TraceRefSchema`,
    `TestResultSchema`, `TRACE_SNAPSHOT_INTERVAL`); registry entries (`LessonSchema`,
    `PatternSchema`, `LldProblemSchema`, `GuidedStepSchema`, `RuleSchema`, `FindingSchema`,
    `RendererSchema`, `QuizSchema`, id schemas) (+ inferred types). See DATA-MODEL.md J02 notes.
  - Migrations: `MIGRATIONS`, `CURRENT_SCHEMA_VERSION` (2), `migrateWorkspaceDoc`.
  - `fixtures`: `parkingLotBoard`, `parkingLotFiles`, `parkingLotLayout`, `parkingLotModel`,
    `counterTrace`, `counterFiles`.
  - Workspace: `workspaceKit` (create/rename/duplicate/delete/move projects and boards),
    `blankCodeBoard`, `STARTER_FILE`, `STORAGE_SCOPE` ('javalab'), `defaultDeps`,
    `decodeWorkspace` (stored → safe data + warnings/backups), `encodeWorkspace`, `encodeChanges`.
- **Status:** J02 — every schema in DATA-MODEL.md, saved format v2, fixtures.

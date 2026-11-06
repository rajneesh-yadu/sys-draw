# core

Zod schemas and types (docs/DATA-MODEL.md), the saved-format migration chain, and the code-board
workspace (the platform projects/tabs kit bound to `CodeBoard`). Pure TS: no React, no I/O.

- **Depends on:** platform.
- **Public API:** `index.ts` only.
  - Schemas: `SourceFileSchema`, `CodeBoardSchema`, `DiagramLayoutSchema`, `WorkspaceDocSchema`,
    `SettingsSchema`, `ProjectSchema`, `JAVA_VERSIONS`, `MODE_IDS` (+ inferred types).
  - Migrations: `MIGRATIONS`, `CURRENT_SCHEMA_VERSION` (1), `migrateWorkspaceDoc`.
  - Workspace: `workspaceKit` (create/rename/duplicate/delete/move projects and boards),
    `blankCodeBoard`, `STARTER_FILE`, `STORAGE_SCOPE` ('javalab'), `defaultDeps`,
    `decodeWorkspace` (stored → safe data + warnings/backups), `encodeWorkspace`, `encodeChanges`.
- **Status:** J01 — minimal board schema for create/save. J02 adds CodeModel, Trace, TestResult,
  registry entry schemas and fixtures.

Monorepo with two learning apps on one shared platform:
- apps/sysdraw  — system design (HLD) simulator. Docs: apps/sysdraw/docs/
- apps/javalab  — Java, OOP, design patterns and LLD illustrator. Docs: apps/javalab/docs/
- apps/host     — thin shell that mounts both apps at /sysdraw and /javalab (same origin)
- packages/platform — shared: registry kit, workspace/tabs, persistence, modes,
  problems, ui kit, cross-app links. Docs: packages/platform/README.md
- runner/       — local Java 21 service that compiles, runs and traces Java code.

Rules:
- Read /CLAUDE.md of the app you're working in for context.
- Do ONLY the task given. Read docs/PROGRESS.md of the app you're working in, then only
  the folders the task lists. Never read the other app unless the task says so.
- Apps import platform only via packages/platform/src/index.ts. Apps never import each other.
- Everything is data-driven (registry entries validated by Zod).
- TypeScript strict; tests with Vitest; keep `pnpm -r test` and `pnpm -r build` green.
- Run tests with --reporter=dot and only show failures.
- End by appending a handoff note to the app's docs/PROGRESS.md and listing touched files.
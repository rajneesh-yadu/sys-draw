# Learning labs monorepo

Two browser learning apps on one shared platform, served from one origin so they share one local workspace.

| Path                | What                                                                                         |
| ------------------- | -------------------------------------------------------------------------------------------- |
| `apps/sysdraw`      | SysDraw: system design (HLD) simulator. Docs in `apps/sysdraw/docs/`                         |
| `apps/host`         | Thin shell: mounts SysDraw at `/sysdraw`, JavaLab at `/javalab` (coming soon)                |
| `packages/platform` | Shared kits: registry, workspace/tabs, persistence, links, modes, problems, progress, UI kit |

```sh
corepack enable        # once, provides the pinned pnpm
pnpm install
pnpm dev               # host on http://localhost:5173 → /sysdraw
```

| Command      | What it does                                                   |
| ------------ | -------------------------------------------------------------- |
| `pnpm dev`   | Host dev server (every app, one origin)                        |
| `pnpm build` | `pnpm -r build`: type-check and build every package            |
| `pnpm test`  | `pnpm -r test`: Vitest in every package                        |
| `pnpm lint`  | `pnpm -r lint`: ESLint incl. module and package boundaries     |
| `pnpm e2e`   | `pnpm -r e2e`: SysDraw's suite (standalone) + host smoke tests |

Run `pnpm exec playwright install chromium` once per machine before `pnpm e2e`. A single app can still run on its own: `pnpm --filter @repo/sysdraw dev`.

/**
 * @repo/platform — public API. Apps import ONLY from this file (`@repo/platform`), plus the
 * React UI kit from `@repo/platform/ui` (src/ui/index.ts). This entry stays React-free so pure
 * code (SysDraw's engine worker, core) can import it. See ../README.md.
 */
export * from './validation';
export * from './migrations';
export * from './registry';
export * from './commands';
export * from './workspace';
export * from './persistence';
export * from './links';
export * from './modes';
export * from './progress';
export * from './problems';
export * from './cloud';

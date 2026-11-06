/**
 * Type of `@repo/sysdraw/mount` as the host sees it (tsconfig `paths` points here), so the host
 * typechecks without compiling SysDraw's sources under its own config. Must match
 * apps/sysdraw/src/app/mount.tsx.
 */
export declare function mount(el: HTMLElement): Promise<() => void>;

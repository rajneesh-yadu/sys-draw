/**
 * Type of `@repo/javalab/mount` as the host sees it (tsconfig `paths` points here), so the host
 * typechecks without compiling JavaLab's sources under its own config. Must match
 * apps/javalab/src/app/mount.tsx.
 */
export declare function mount(el: HTMLElement): Promise<() => void>;

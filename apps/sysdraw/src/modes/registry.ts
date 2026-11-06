/**
 * The mode registry: every `controllers/*.ts` default export is auto-discovered, like registry
 * entries. Adding a mode = adding one controller file (its id must be a core `ModeId`).
 */
import { createModeRegistryOf, ModeRegistryError, type ModeRegistryOf } from '@repo/platform';
import type { AnyModeController, ModeId } from './types';

export { ModeRegistryError };

export type ModeRegistry = ModeRegistryOf<AnyModeController>;

export function createModeRegistry(modules: Record<string, unknown>): ModeRegistry {
  return createModeRegistryOf<AnyModeController>(modules);
}

/** The app's modes, discovered from controllers/ (test files excluded). */
export const modes: ModeRegistry = createModeRegistry(
  import.meta.glob(['./controllers/*.ts', '!./controllers/*.test.ts'], { eager: true }),
);

export const modeLabel = (id: ModeId | string): string => modes.get(id)?.label ?? id;

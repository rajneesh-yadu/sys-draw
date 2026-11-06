/**
 * A mode registry: every controller file's default export is auto-discovered (pass the app's
 * `import.meta.glob(..., { eager: true })`), like registry entries. Sorted by `order`.
 */
import { isModeController } from './define';
import type { AnyModeControllerOf } from './types';

export class ModeRegistryError extends Error {}

export interface ModeRegistryOf<M> {
  list(): M[];
  get(id: string): M | undefined;
  require(id: string): M;
}

export function createModeRegistryOf<M extends AnyModeControllerOf>(
  modules: Record<string, unknown>,
): ModeRegistryOf<M> {
  const byId = new Map<string, M>();
  for (const [file, mod] of Object.entries(modules)) {
    const entry = (mod as { default?: unknown }).default;
    if (!isModeController(entry))
      throw new ModeRegistryError(`${file}: default export is not a defineMode(...) controller`);
    if (byId.has(entry.id)) throw new ModeRegistryError(`${file}: duplicate mode id "${entry.id}"`);
    byId.set(entry.id, entry as M);
  }
  const sorted = [...byId.values()].sort((a, b) => a.order - b.order);
  return {
    list: () => sorted,
    get: (id) => byId.get(id),
    require(id) {
      const m = byId.get(id);
      if (!m) throw new ModeRegistryError(`Unknown mode "${id}"`);
      return m;
    },
  };
}

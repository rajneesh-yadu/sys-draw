/**
 * Turns `import.meta.glob` results into entries. A file may export its entry as default or named;
 * every export created by a define* helper is collected, anything else is ignored.
 */
import { RegistryLoadError, type SourceGroup as PlatformSourceGroup } from '@repo/platform';
import { registryKit, type AnyRegistryEntry, type RegistryKind } from './define';

export type SourceGroup = PlatformSourceGroup<RegistryKind>;

export interface DiscoveredEntry {
  kind: RegistryKind;
  entry: AnyRegistryEntry;
  /** File the entry came from, e.g. './components/cache/cache.ts'. */
  source: string;
}

export { RegistryLoadError };

export function discoverEntries(groups: readonly SourceGroup[]): DiscoveredEntry[] {
  return registryKit.discover(groups) as DiscoveredEntry[];
}

/**
 * Registry kit: the extension contract every app builds its registry on.
 * `createRegistryKit(schemas)` gives one `define(kind, input)` validator per entry kind (bind it as
 * `defineComponent = (x) => kit.define('component', x)`), `discover` turns `import.meta.glob`
 * results into entries, and `index` builds the id lookup. Apps keep their own schemas and filters.
 */
import { z } from 'zod';
import { safeParseReadable } from '../validation';

export class RegistryEntryError<K extends string = string> extends Error {
  readonly kind: K;
  readonly entryId: string;
  readonly errors: string[];
  constructor(kind: K, entryId: string, errors: string[]) {
    super(`Invalid ${kind} "${entryId}":\n  - ${errors.join('\n  - ')}`);
    this.name = 'RegistryEntryError';
    this.kind = kind;
    this.entryId = entryId;
    this.errors = errors;
  }
}

export class RegistryLoadError extends Error {
  readonly errors: string[];
  constructor(errors: string[]) {
    super(`Registry failed to load:\n  - ${errors.join('\n  - ')}`);
    this.name = 'RegistryLoadError';
    this.errors = errors;
  }
}

/** Freeze plain data deeply; Zod schemas and functions are left alone (Zod caches on its instances). */
export function deepFreeze<T>(value: T): T {
  if (typeof value !== 'object' || value === null) return value;
  if (value instanceof z.ZodType || Object.isFrozen(value)) return value;
  for (const v of Object.values(value)) deepFreeze(v);
  return Object.freeze(value);
}

/** "component" → "Component" (for `defineComponent` in messages). */
export const capitalize = (s: string) => `${s[0]!.toUpperCase()}${s.slice(1)}`;

export interface SourceGroup<K extends string = string> {
  /** Kind every entry in these files must be. */
  kind: K;
  /** `import.meta.glob(..., { eager: true })` result: file path → module namespace. */
  modules: Record<string, unknown>;
}

export interface DiscoveredEntry<K extends string = string, E = unknown> {
  kind: K;
  entry: E;
  /** File the entry came from, e.g. './components/cache/cache.ts'. */
  source: string;
}

export interface RegistryIndex<K extends string, E extends { id: string }> {
  get(id: string, kind?: K): E | undefined;
  /** Like `get` but throws a readable error when missing. */
  require(id: string, kind: K): E;
  has(id: string): boolean;
  kindOf(id: string): K | undefined;
  sourceOf(id: string): string | undefined;
  /** Entries sorted by kind (in `kinds` order) then id, kept when `keep` returns true. */
  list(keep?: (kind: K, entry: E) => boolean): E[];
  readonly size: number;
}

export interface RegistryKit<S extends Record<string, z.ZodType>> {
  readonly kinds: readonly (keyof S & string)[];
  /** Validate with Zod, throw `RegistryEntryError` naming the entry, return a frozen entry. */
  define<K extends keyof S & string>(kind: K, input: z.input<S[K]>): z.output<S[K]>;
  /** Kind of a value created by `define`, else undefined. */
  kindOf(value: unknown): (keyof S & string) | undefined;
  /** Every `define`d export of each file; files with none or with the wrong kind fail. */
  discover(
    groups: readonly SourceGroup<keyof S & string>[],
  ): DiscoveredEntry<keyof S & string, z.output<S[keyof S]>>[];
  /** Lookup by id; ids are unique across kinds. `missingHint(kind)` extends the "unknown" message. */
  index(
    discovered: readonly DiscoveredEntry<keyof S & string, z.output<S[keyof S]> & { id: string }>[],
    options?: { missingHint?: (kind: keyof S & string) => string },
  ): RegistryIndex<keyof S & string, z.output<S[keyof S]> & { id: string }>;
}

/** `kinds` order = the key order of `schemas` (used for sorting). */
export function createRegistryKit<S extends Record<string, z.ZodType>>(schemas: S): RegistryKit<S> {
  type K = keyof S & string;
  const kinds = Object.keys(schemas) as K[];
  /** Entries created by `define`, with their kind. Discovery only collects these. */
  const entryKinds = new WeakMap<object, K>();

  const kindOf = (value: unknown): K | undefined =>
    typeof value === 'object' && value !== null ? entryKinds.get(value) : undefined;

  function define<T extends K>(kind: T, input: z.input<S[T]>): z.output<S[T]> {
    const res = safeParseReadable(schemas[kind] as S[T], input);
    if (!res.ok) {
      const id = (input as { id?: unknown } | null)?.id;
      throw new RegistryEntryError(kind, typeof id === 'string' ? id : '(no id)', res.errors);
    }
    const entry = deepFreeze(res.value) as z.output<S[T]>;
    entryKinds.set(entry as object, kind);
    return entry;
  }

  function discover(groups: readonly SourceGroup<K>[]) {
    const out: DiscoveredEntry<K, z.output<S[K]>>[] = [];
    const errors: string[] = [];
    for (const { kind, modules } of groups) {
      for (const path of Object.keys(modules).sort()) {
        const mod = modules[path];
        const seen = new Set<object>();
        if (typeof mod === 'object' && mod !== null) {
          for (const value of Object.values(mod)) {
            const valueKind = kindOf(value);
            if (!valueKind || seen.has(value as object)) continue;
            seen.add(value as object);
            if (valueKind !== kind) {
              errors.push(`${path}: exports a ${valueKind} but this folder holds ${kind} entries`);
              continue;
            }
            out.push({ kind, entry: value as z.output<S[K]>, source: path });
          }
        }
        if (seen.size === 0)
          errors.push(`${path}: exports no define${capitalize(kind)}(...) entry`);
      }
    }
    if (errors.length > 0) throw new RegistryLoadError(errors);
    return out;
  }

  function index<E extends { id: string }>(
    discovered: readonly DiscoveredEntry<K, E>[],
    options: { missingHint?: (kind: K) => string } = {},
  ): RegistryIndex<K, E> {
    const byId = new Map<string, DiscoveredEntry<K, E>>();
    const errors: string[] = [];
    for (const d of discovered) {
      const prev = byId.get(d.entry.id);
      if (prev) {
        errors.push(
          `Duplicate id "${d.entry.id}" in ${prev.source} (${prev.kind}) and ${d.source} (${d.kind})`,
        );
        continue;
      }
      byId.set(d.entry.id, d);
    }
    if (errors.length > 0) throw new RegistryLoadError(errors);

    const kindRank = (k: K) => kinds.indexOf(k);
    const sorted = [...byId.values()].sort(
      (a, b) => kindRank(a.kind) - kindRank(b.kind) || (a.entry.id < b.entry.id ? -1 : 1),
    );

    function get(id: string, kind?: K): E | undefined {
      const d = byId.get(id);
      if (!d || (kind !== undefined && d.kind !== kind)) return undefined;
      return d.entry;
    }

    return {
      get,
      require(id, kind) {
        const entry = get(id, kind);
        if (!entry) {
          const other = byId.get(id);
          const hint = options.missingHint ? ` — ${options.missingHint(kind)}` : '';
          throw new Error(
            other
              ? `Registry id "${id}" is a ${other.kind}, not a ${kind}`
              : `Unknown ${kind} "${id}"${hint}`,
          );
        }
        return entry;
      },
      has: (id) => byId.has(id),
      kindOf: (id) => byId.get(id)?.kind,
      sourceOf: (id) => byId.get(id)?.source,
      list: (keep) =>
        sorted.filter((d) => (keep ? keep(d.kind, d.entry) : true)).map((d) => d.entry),
      size: byId.size,
    };
  }

  return { kinds, define, kindOf, discover, index: index as RegistryKit<S>['index'] };
}

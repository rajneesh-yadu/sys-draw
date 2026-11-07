/**
 * Folder-based discovery. Each registry folder (lessons, patterns, lld, rules, renderers, quizzes)
 * globs its own `entry.ts` files and `trace.json` files; `buildRegistry` turns them into one
 * validated index and checks the folder conventions:
 * - an entry lives at `<folder>/<id without its prefix, dots as slashes>/entry.ts`
 *   (`lesson.core.pass-by-value` → `lessons/core/pass-by-value/entry.ts`), one entry per file;
 * - every `trace` an entry names exists next to its entry.ts.
 * All problems are collected and thrown together as one `RegistryLoadError`.
 */
import { RegistryLoadError, safeParseReadable, type RegistryIndex } from '@repo/platform';
import {
  TraceSchema,
  type DebugItem,
  type Lesson,
  type LldProblem,
  type Pattern,
  type Quiz,
  type Renderer,
  type Rule,
  type Trace,
} from '@/core';
import { registryKit, type RegistryKind } from './kit';

export type RegistryEntry = Lesson | Pattern | LldProblem | Rule | Renderer | Quiz | DebugItem;
type TraceLoader = () => Promise<unknown>;

export interface RegistryFolder {
  kind: RegistryKind;
  /** Folder under src/registry, e.g. 'lessons'. */
  folder: string;
  /** `import.meta.glob('./**\/entry.ts', { eager: true })` from inside the folder. */
  modules: Record<string, unknown>;
  /** `import.meta.glob('./**\/trace.json', { import: 'default' })` from inside the folder. */
  traces?: Record<string, TraceLoader>;
}

export interface JavaLabRegistry extends RegistryIndex<RegistryKind, RegistryEntry> {
  lessons(): Lesson[];
  patterns(): Pattern[];
  lldProblems(): LldProblem[];
  rules(): Rule[];
  renderers(): Renderer[];
  quizzes(): Quiz[];
  /** Debug-mode items (J20). */
  debugItems(): DebugItem[];
  /** Folder of an entry relative to src/registry, e.g. 'patterns/strategy'. */
  folderOf(id: string): string | undefined;
  /**
   * Load and validate a recorded trace. `path` defaults to the entry's own `trace`; pass a quiz's
   * trace path for a lesson's predict quiz.
   */
  loadTrace(id: string, path?: string): Promise<Trace>;
}

/** 'pattern.strategy' → 'strategy'; 'lesson.core.pass-by-value' → 'core/pass-by-value'. */
export const folderPathOf = (id: string) => id.split('.').slice(1).join('/');

/** './a/b/../c.json' → 'a/c.json' (no leading './'). */
function normalise(path: string): string {
  const out: string[] = [];
  for (const part of path.split('/')) {
    if (part === '' || part === '.') continue;
    if (part === '..') out.pop();
    else out.push(part);
  }
  return out.join('/');
}

export function tracesNamedBy(kind: RegistryKind, entry: RegistryEntry): string[] {
  const out: string[] = [];
  if (kind === 'lesson') {
    const l = entry as Lesson;
    out.push(l.trace);
    for (const q of l.predict ?? []) if (q.trace) out.push(q.trace);
  } else if (kind === 'pattern') out.push((entry as Pattern).trace);
  else if (kind === 'quiz' && (entry as Quiz).trace) out.push((entry as Quiz).trace!);
  return out;
}

export function buildRegistry(folders: readonly RegistryFolder[]): JavaLabRegistry {
  const errors: string[] = [];
  const traces = new Map<string, TraceLoader>();
  const folderOfKind = new Map<RegistryKind, string>();
  const groups = folders.map((f) => {
    folderOfKind.set(f.kind, f.folder);
    for (const [key, load] of Object.entries(f.traces ?? {})) {
      traces.set(normalise(`${f.folder}/${key}`), load);
    }
    const modules: Record<string, unknown> = {};
    for (const [key, mod] of Object.entries(f.modules)) {
      modules[`./${normalise(`${f.folder}/${key}`)}`] = mod;
    }
    return { kind: f.kind, modules };
  });

  let discovered: ReturnType<typeof registryKit.discover> = [];
  try {
    discovered = registryKit.discover(groups);
  } catch (e) {
    if (e instanceof RegistryLoadError) errors.push(...e.errors);
    else throw e;
  }

  const dirOf = new Map<string, string>();
  for (const d of discovered) {
    const folder = folderOfKind.get(d.kind)!;
    const expected = `./${folder}/${folderPathOf(d.entry.id)}/entry.ts`;
    if (d.source !== expected) {
      errors.push(`${d.source}: "${d.entry.id}" belongs in ${expected}`);
      continue;
    }
    const dir = normalise(expected.replace(/\/entry\.ts$/, ''));
    dirOf.set(d.entry.id, dir);
    for (const t of tracesNamedBy(d.kind, d.entry as RegistryEntry)) {
      const key = normalise(`${dir}/${t}`);
      if (!traces.has(key)) errors.push(`${d.source}: trace "${t}" not found (expected ${key})`);
    }
  }

  let index: RegistryIndex<RegistryKind, RegistryEntry> | undefined;
  try {
    index = registryKit.index(discovered as never, {
      missingHint: (kind) =>
        `add a folder with an entry.ts under src/registry/${folderOfKind.get(kind) ?? kind}/`,
    }) as unknown as RegistryIndex<RegistryKind, RegistryEntry>;
  } catch (e) {
    if (e instanceof RegistryLoadError) errors.push(...e.errors);
    else throw e;
  }
  if (errors.length > 0 || !index) throw new RegistryLoadError(errors);
  const idx = index;

  const ofKind = <E extends RegistryEntry>(kind: RegistryKind) =>
    idx.list((k) => k === kind) as E[];

  return {
    get: idx.get,
    require: idx.require,
    has: idx.has,
    kindOf: idx.kindOf,
    sourceOf: idx.sourceOf,
    list: idx.list,
    size: idx.size,
    lessons: () => ofKind<Lesson>('lesson'),
    patterns: () => ofKind<Pattern>('pattern'),
    lldProblems: () => ofKind<LldProblem>('lldProblem'),
    rules: () => ofKind<Rule>('rule'),
    renderers: () => ofKind<Renderer>('renderer'),
    quizzes: () => ofKind<Quiz>('quiz'),
    debugItems: () => ofKind<DebugItem>('debugItem'),
    folderOf: (id) => dirOf.get(id),
    async loadTrace(id, path) {
      const entry = idx.get(id);
      const kind = idx.kindOf(id);
      if (!entry || !kind) throw new Error(`Unknown registry id "${id}"`);
      const named = path ?? tracesNamedBy(kind, entry)[0];
      if (!named) throw new Error(`"${id}" has no recorded trace`);
      const key = normalise(`${dirOf.get(id)}/${named}`);
      const load = traces.get(key);
      if (!load) throw new Error(`Trace ${key} not found`);
      const res = safeParseReadable(TraceSchema, await load());
      if (!res.ok) throw new Error(`Invalid trace ${key}:\n  - ${res.errors.join('\n  - ')}`);
      return res.value;
    },
  };
}

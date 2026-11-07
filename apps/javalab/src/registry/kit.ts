/**
 * What registry entry files import: the `define*` helpers (platform registry kit bound to the
 * JavaLab schemas) and `javaFiles` for turning an entry folder's `files/**\/*.java` into
 * SourceFiles. Entry files import this file directly (not index.ts) to avoid an import cycle with
 * discovery.
 */
import { createRegistryKit, safeParseReadable } from '@repo/platform';
import {
  DebugItemSchema,
  LessonSchema,
  LldProblemSchema,
  PatternSchema,
  QuizSchema,
  RendererSchema,
  RuleSchema,
  SourceFilesSchema,
  type SourceFile,
} from '@/core';

/** Kind names; key order = sort order of `registry.list()`. */
export const registryKit = createRegistryKit({
  lesson: LessonSchema,
  pattern: PatternSchema,
  lldProblem: LldProblemSchema,
  rule: RuleSchema,
  renderer: RendererSchema,
  quiz: QuizSchema,
  debugItem: DebugItemSchema,
});
export type RegistryKind = (typeof registryKit.kinds)[number];
export const REGISTRY_KINDS = registryKit.kinds;

type In<K extends RegistryKind> = Parameters<typeof registryKit.define<K>>[1];

export const defineLesson = (input: In<'lesson'>) => registryKit.define('lesson', input);
export const definePattern = (input: In<'pattern'>) => registryKit.define('pattern', input);
export const defineLldProblem = (input: In<'lldProblem'>) =>
  registryKit.define('lldProblem', input);
export const defineRule = (input: In<'rule'>) => registryKit.define('rule', input);
export const defineRenderer = (input: In<'renderer'>) => registryKit.define('renderer', input);
export const defineQuiz = (input: In<'quiz'>) => registryKit.define('quiz', input);
export const defineDebugItem = (input: In<'debugItem'>) => registryKit.define('debugItem', input);

/**
 * `import.meta.glob('./files/**\/*.java', { query: '?raw', import: 'default', eager: true })`
 * → SourceFiles whose paths start after `<under>/` (default `files`), sorted by path:
 * './files/fees/Main.java' → 'fees/Main.java'. Use `under: 'files/example'` for sub-sets.
 */
export function javaFiles(modules: Record<string, unknown>, under = 'files'): SourceFile[] {
  const marker = `${under.replace(/^\.?\/|\/$/g, '')}/`;
  const files = Object.entries(modules).map(([key, content]) => {
    const rel = key.replace(/^\.\//, '');
    const at = rel.startsWith(marker) ? 0 : rel.indexOf(`/${marker}`) + 1;
    if (at === 0 && !rel.startsWith(marker)) {
      throw new Error(`javaFiles: "${key}" is not under "${marker}"`);
    }
    if (typeof content !== 'string') {
      throw new Error(`javaFiles: "${key}" was not loaded as text (use { query: '?raw' })`);
    }
    return { path: rel.slice(at + marker.length), content };
  });
  files.sort((a, b) => (a.path < b.path ? -1 : 1));
  const res = safeParseReadable(SourceFilesSchema, files);
  if (!res.ok) throw new Error(`javaFiles:\n  - ${res.errors.join('\n  - ')}`);
  return res.value;
}

/**
 * `javaFiles` for one sub-folder of a glob that covers several (J15): keeps only the modules under
 * `under` and strips that prefix. `javaFilesUnder(all, 'files/hidden')`. Empty when none match.
 */
export function javaFilesUnder(modules: Record<string, unknown>, under: string): SourceFile[] {
  const marker = `${under.replace(/^\.?\/|\/$/g, '')}/`;
  const picked = Object.fromEntries(
    Object.entries(modules).filter(([key]) => {
      const rel = key.replace(/^\.\//, '');
      return rel.startsWith(marker) || rel.includes(`/${marker}`);
    }),
  );
  return Object.keys(picked).length === 0 ? [] : javaFiles(picked, under);
}

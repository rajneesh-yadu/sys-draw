/**
 * What `pnpm javalab:record` re-records: every trace an entry names, with the code that trace
 * must run (the same files `registry.test.ts` compares the trace against).
 */
import type { Lesson, Pattern, Quiz, SourceFile } from '@/core';
import { folderPathOf, type JavaLabRegistry } from './build';

export interface RecordingTarget {
  /** Entry id, e.g. 'lesson.core.pass-by-value'. */
  id: string;
  /** Entry folder relative to src/registry, e.g. 'lessons/core/pass-by-value'. */
  folder: string;
  /** Trace path inside the folder, e.g. 'trace.json'. */
  trace: string;
  files: SourceFile[];
}

export function recordingTargets(reg: JavaLabRegistry): RecordingTarget[] {
  const out: RecordingTarget[] = [];
  const folderOf = (id: string) => reg.folderOf(id) ?? folderPathOf(id);
  for (const l of reg.lessons() as Lesson[]) {
    out.push({ id: l.id, folder: folderOf(l.id), trace: l.trace, files: l.files });
    for (const q of l.predict ?? []) {
      if (q.trace) {
        out.push({ id: l.id, folder: folderOf(l.id), trace: q.trace, files: q.files ?? l.files });
      }
    }
  }
  for (const p of reg.patterns() as Pattern[]) {
    out.push({ id: p.id, folder: folderOf(p.id), trace: p.trace, files: p.example });
  }
  for (const q of reg.quizzes() as Quiz[]) {
    if (q.trace)
      out.push({ id: q.id, folder: folderOf(q.id), trace: q.trace, files: q.files ?? [] });
  }
  return out;
}

/**
 * Targets under `folder` (relative to src/registry): an entry folder, or a parent such as
 * 'lessons' or 'lessons/core'. '' or '.' selects everything.
 */
export function targetsUnder(
  targets: readonly RecordingTarget[],
  folder: string,
): RecordingTarget[] {
  const f = folder
    .replace(/\\/g, '/')
    .replace(/^\.\/?/, '')
    .replace(/\/+$/, '');
  if (f === '') return [...targets];
  return targets.filter((t) => t.folder === f || t.folder.startsWith(`${f}/`));
}

/**
 * File sets of a problem: what changed between two versions of the code (the follow-up rubric
 * check), and the stages of a reference solution (base, then each follow-up applied in order).
 */
import type { LldProblem, ReferenceSolution, SourceFile } from '@/core';
import { isTestFile } from '@/runner-client';

/** Same code, ignoring line endings, trailing spaces and blank lines at either end. */
export function sameCode(a: string, b: string): boolean {
  const norm = (s: string) =>
    s
      .replace(/\r\n?/g, '\n')
      .replace(/[ \t]+$/gm, '')
      .trim();
  return norm(a) === norm(b);
}

export interface FileChanges {
  /** Existing files whose code changed (what the follow-up rubric counts). */
  changed: string[];
  /** New files (good: new classes instead of edits). */
  added: string[];
  deleted: string[];
}

/** What changed from `before` to `after`. Test files are left out (they come with follow-ups). */
export function changedFiles(
  before: readonly SourceFile[],
  after: readonly SourceFile[],
): FileChanges {
  const code = (files: readonly SourceFile[]) => files.filter((f) => !isTestFile(f));
  const old = new Map(code(before).map((f) => [f.path, f.content]));
  const now = new Map(code(after).map((f) => [f.path, f.content]));
  const changed: string[] = [];
  const added: string[] = [];
  const deleted: string[] = [];
  for (const [path, content] of now) {
    const was = old.get(path);
    if (was === undefined) added.push(path);
    else if (!sameCode(was, content)) changed.push(path);
  }
  for (const path of old.keys()) if (!now.has(path)) deleted.push(path);
  return { changed: changed.sort(), added: added.sort(), deleted: deleted.sort() };
}

/** Changed + deleted existing files: the number the rubric limits. */
export const touchedCount = (c: FileChanges) => c.changed.length + c.deleted.length;

/** `files` with `overlay` added or replaced by path, sorted by path. */
export function overlayFiles(
  files: readonly SourceFile[],
  overlay: readonly SourceFile[],
): SourceFile[] {
  const byPath = new Map(files.map((f) => [f.path, f]));
  for (const f of overlay) byPath.set(f.path, f);
  return [...byPath.values()].sort((a, b) => (a.path < b.path ? -1 : 1));
}

export interface ReferenceStage {
  /** 'base' or a follow-up id. */
  id: string;
  /** All code at this stage. */
  files: SourceFile[];
  /** Against the previous stage (empty for base). */
  changes: FileChanges;
  notes: string;
}

/** The reference's base, then one stage per follow-up it implements, in the problem's order. */
export function referenceStages(
  problem: LldProblem,
  solution: ReferenceSolution,
): ReferenceStage[] {
  const stages: ReferenceStage[] = [
    {
      id: 'base',
      files: [...solution.files],
      changes: { changed: [], added: [], deleted: [] },
      notes: solution.notes,
    },
  ];
  for (const fu of problem.followUps) {
    const step = solution.followUps?.find((f) => f.id === fu.id);
    if (!step) break;
    const prev = stages[stages.length - 1]!.files;
    const files = overlayFiles(prev, step.files);
    stages.push({ id: fu.id, files, changes: changedFiles(prev, files), notes: step.notes });
  }
  return stages;
}

/** Simple class name of a test file: 'parking/LotTest.java' → 'LotTest'. */
export function testClassOf(file: SourceFile): string {
  return file.path.replace(/^.*\//, '').replace(/\.java$/, '');
}

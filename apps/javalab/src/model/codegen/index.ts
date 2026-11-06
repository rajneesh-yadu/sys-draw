/**
 * Code generator (J07): diagram edits → minimal text edits → re-parse to confirm. The diagram
 * never writes code itself; it sends a `DiagramEdit` and the app stores the returned files as
 * one undoable command.
 */
import type { CodeModel, SourceFile } from '@/core';
import { ModelSession } from '../session';
import { parseFile } from '../syntax';
import { planEdit, PlanError } from './plan';
import { applyEdits } from './text';
import type { DiagramEdit, EditResult } from './types';

export * from './types';
export { applyEdits, type TextEdit } from './text';

export interface EditOptions {
  /** Reuse a session's per-file cache (the store keeps one per board). */
  session?: ModelSession;
  /** The current model, if the caller already has it for exactly these files. */
  model?: CodeModel;
}

/** Plan, apply and confirm one diagram edit. Never throws for a refused edit. */
export function editCode(
  files: readonly SourceFile[],
  edit: DiagramEdit,
  options: EditOptions = {},
): EditResult {
  const session = options.session ?? new ModelSession();
  const model = options.model ?? session.update(files);
  let plan;
  try {
    plan = planEdit(files, model, edit);
  } catch (e) {
    if (e instanceof PlanError) return { ok: false, reason: e.message };
    throw e;
  }
  const changed: string[] = [];
  const next: SourceFile[] = files.map((f) => {
    const edits = plan.edits.get(f.path);
    if (!edits || edits.length === 0) return f;
    const content = applyEdits(f.content, edits);
    if (content === f.content) return f;
    changed.push(f.path);
    return { path: f.path, content };
  });
  next.push(...plan.created);
  const created = plan.created.map((f) => f.path);
  if (changed.length === 0 && created.length === 0) {
    return { ok: true, label: plan.label, files: [...files], changed, created, model };
  }
  for (const path of [...changed, ...created]) {
    const f = next.find((x) => x.path === path)!;
    const r = parseFile(path, f.content);
    if (!r.ok) {
      return {
        ok: false,
        reason: `The generated code for "${plan.label}" did not parse (${r.diagnostic.message}); nothing was changed`,
      };
    }
  }
  const after = session.update(next);
  const problem = plan.expect(after);
  if (problem) return { ok: false, reason: `${problem}; nothing was changed` };
  return { ok: true, label: plan.label, files: next, changed, created, model: after };
}

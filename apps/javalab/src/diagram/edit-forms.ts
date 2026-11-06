/**
 * Pure helpers behind the diagram's edit dialogs (J07): parse what the user typed into the
 * `DiagramEdit`s the model's code generator understands, and say which relations make sense.
 */
import type { TypeModel, Visibility } from '@/core';
import type { DrawnRelationKind, MemberRef, ParamSpec } from '@/model';

/** Diagram outcome of an edit; the app's store answers with this shape. */
export type EditOutcome = { ok: true } | { ok: false; reason: string };

/** `f:name` → field, `m:3` → method #3 (UmlMember ids). */
export function memberRefOf(memberId: string): MemberRef | undefined {
  if (memberId.startsWith('f:')) return { kind: 'field', name: memberId.slice(2) };
  if (memberId.startsWith('m:')) {
    const index = Number(memberId.slice(2));
    return Number.isInteger(index) && index >= 0 ? { kind: 'method', index } : undefined;
  }
  return undefined;
}

/** Split at top-level commas (not inside `<...>`). */
function splitTop(text: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = '';
  for (const ch of text) {
    if (ch === '<') depth++;
    if (ch === '>') depth--;
    if (ch === ',' && depth === 0) {
      out.push(cur);
      cur = '';
    } else cur += ch;
  }
  out.push(cur);
  return out;
}

/**
 * `Vehicle vehicle, Map<String, Integer> rates` → params. Also accepts UML order
 * (`vehicle: Vehicle`). Returns a message when a part can't be read.
 */
export function parseParams(text: string): ParamSpec[] | string {
  if (!text.trim()) return [];
  const out: ParamSpec[] = [];
  for (const raw of splitTop(text)) {
    const part = raw.trim();
    if (!part) return 'Empty parameter (check the commas)';
    const uml = /^([A-Za-z_$][\w$]*)\s*:\s*(.+)$/.exec(part);
    if (uml) {
      out.push({ name: uml[1]!, type: uml[2]!.trim() });
      continue;
    }
    const java = /^(.+?)\s+([A-Za-z_$][\w$]*)$/.exec(part);
    if (!java) return `Write "${part}" as "Type name"`;
    out.push({ name: java[2]!, type: java[1]!.trim() });
  }
  return out;
}

export interface RelationChoice {
  kind: DrawnRelationKind;
  label: string;
  /** Has-a relations take a field name and a many toggle. */
  hasA: boolean;
}

export const RELATION_CHOICES: readonly RelationChoice[] = [
  { kind: 'inheritance', label: 'Inheritance (extends)', hasA: false },
  { kind: 'realization', label: 'Realization (implements)', hasA: false },
  { kind: 'composition', label: 'Composition (owns, creates)', hasA: true },
  { kind: 'aggregation', label: 'Aggregation (has, given)', hasA: true },
  { kind: 'association', label: 'Association (knows)', hasA: true },
];

/** The relation a drag from `from` to `to` most likely means. */
export function suggestRelation(from: TypeModel, to: TypeModel): DrawnRelationKind {
  if (to.kind === 'interface') return from.kind === 'interface' ? 'inheritance' : 'realization';
  if (
    to.kind === 'abstract' &&
    from.kind !== 'record' &&
    from.kind !== 'enum' &&
    from.kind !== 'interface'
  ) {
    return 'inheritance';
  }
  return 'association';
}

export const VISIBILITY_OPTIONS: readonly { value: Visibility; label: string }[] = [
  { value: 'public', label: '+ public' },
  { value: 'protected', label: '# protected' },
  { value: 'package', label: '~ package' },
  { value: 'private', label: '- private' },
];

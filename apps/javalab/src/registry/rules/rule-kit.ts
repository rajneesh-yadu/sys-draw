/**
 * Shared helpers for rule checks (J14). Pure functions over the CodeModel (core types only), so
 * each rule's `check` stays short. Not an entry: discovery only picks up `<slug>/entry.ts`.
 */
import type { CodeModel, Finding, MethodModel, Range, Rule, RuleId, TypeModel } from '@/core';
import { javaFiles } from '../kit';

export type Fixtures = NonNullable<Rule['fixtures']>;

/** `rules/<slug>/files/{failing,passing}` → Rule.fixtures. Pass the two globs inline (Vite). */
export function ruleFixtures(
  failing: Record<string, unknown>,
  passing: Record<string, unknown>,
  expect: string[],
): Fixtures {
  return {
    failing: javaFiles(failing, 'files/failing'),
    passing: javaFiles(passing, 'files/passing'),
    expect,
  };
}

/** 'a.b.Outer$Inner' → 'Inner'; 'List<Spot>' → 'List'. */
export const simple = (name: string): string =>
  name.replace(/<.*$/s, '').replace(/\[\]/g, '').split(/[.$]/).pop() ?? name;

export const isCtor = (t: TypeModel, m: MethodModel) => m.returns === '' && m.name === t.name;
export const ctorsOf = (t: TypeModel) => t.methods.filter((m) => isCtor(t, m));
export const methodsOf = (t: TypeModel) => t.methods.filter((m) => !isCtor(t, m));
export const isConcreteClass = (t: TypeModel) => t.kind === 'class' || t.kind === 'sealed';
export const isClassLike = (t: TypeModel) =>
  t.kind === 'class' || t.kind === 'abstract' || t.kind === 'sealed';

/** The first line of a range (a type or method header), for jump-to-code. */
export function headerOf(range: Range): Range {
  return {
    startLine: range.startLine,
    startColumn: range.startColumn,
    endLine: range.startLine,
    endColumn: range.startColumn,
  };
}

export const typeIndex = (model: CodeModel) => new Map(model.types.map((t) => [t.fqn, t]));

/** Direct board supertypes (the superclass and implemented interfaces that are on the board). */
export function supertypes(model: CodeModel, t: TypeModel): TypeModel[] {
  const idx = typeIndex(model);
  return [t.extends, ...t.implements]
    .map((n) => (n ? idx.get(n) : undefined))
    .filter((x): x is TypeModel => x !== undefined);
}

/** Every board supertype, nearest first. */
export function allSupertypes(model: CodeModel, t: TypeModel): TypeModel[] {
  const out: TypeModel[] = [];
  const seen = new Set<string>([t.fqn]);
  const queue = [t];
  while (queue.length > 0) {
    for (const s of supertypes(model, queue.shift()!)) {
      if (seen.has(s.fqn)) continue;
      seen.add(s.fqn);
      out.push(s);
      queue.push(s);
    }
  }
  return out;
}

/** Board types that directly extend or implement `fqn`. */
export const subtypesOf = (model: CodeModel, fqn: string) =>
  model.types.filter((t) => t.extends === fqn || t.implements.includes(fqn));

/** The supertype method `m` overrides or implements (same name and arity), if any. */
export function overridden(
  model: CodeModel,
  t: TypeModel,
  m: MethodModel,
): { owner: TypeModel; method: MethodModel } | undefined {
  if (m.static || isCtor(t, m)) return undefined;
  for (const s of allSupertypes(model, t)) {
    const hit = s.methods.find(
      (x) => !x.static && x.name === m.name && x.params.length === m.params.length,
    );
    if (hit) return { owner: s, method: hit };
  }
  return undefined;
}

/** `Owner.method` call strings → { owner, method }. */
export function splitCall(call: string): { owner: string; method: string } {
  const at = call.lastIndexOf('.');
  return at < 0
    ? { owner: '', method: call }
    : { owner: call.slice(0, at), method: call.slice(at + 1) };
}

/** Getter (`getX()`/`isX()` returning a field) or setter (`setX(v)` writing one field). */
export function accessorOf(
  t: TypeModel,
  m: MethodModel,
): { kind: 'get' | 'set'; field: string } | undefined {
  const b = m.body;
  if (!b || m.static || isCtor(t, m) || b.statements !== 1) return undefined;
  if (/^(get|is)[A-Z]/.test(m.name) && m.params.length === 0 && b.returnsFields.length === 1) {
    return { kind: 'get', field: b.returnsFields[0]! };
  }
  // record-style accessor: `id()` returning the field `id` (J15)
  if (m.params.length === 0 && b.returnsFields.length === 1 && b.returnsFields[0] === m.name) {
    return { kind: 'get', field: m.name };
  }
  if (/^set[A-Z]/.test(m.name) && m.params.length === 1 && b.writes.length === 1) {
    return { kind: 'set', field: b.writes[0]! };
  }
  return undefined;
}

/** java.lang.Object methods every class may override. */
export const OBJECT_METHODS = new Set(['toString', 'equals', 'hashCode', 'compareTo', 'clone']);

const COLLECTION =
  /^(java\.util\.)?(List|ArrayList|LinkedList|Set|HashSet|LinkedHashSet|TreeSet|SortedSet|NavigableSet|Map|HashMap|LinkedHashMap|TreeMap|SortedMap|NavigableMap|Collection|Queue|Deque|ArrayDeque|PriorityQueue|Stack|Vector)\b/;

/** A JDK mutable collection, map or an array. */
export const isMutableContainer = (type: string) => COLLECTION.test(type) || /\[\]$/.test(type);

/** Makes findings for one rule. */
export function reporter(rule: { id: RuleId; severity: Finding['severity'] }) {
  return (
    f: Omit<Finding, 'ruleId' | 'severity'> & { severity?: Finding['severity'] },
  ): Finding => ({
    ruleId: rule.id,
    severity: f.severity ?? rule.severity,
    message: f.message,
    file: f.file,
    range: f.range,
    types: f.types,
    ...(f.suggestPattern ? { suggestPattern: f.suggestPattern } : {}),
  });
}

/** 'a, b and c'. */
export function list(items: string[], max = 4): string {
  const shown = items.slice(0, max);
  const more = items.length - shown.length;
  if (more > 0) return `${shown.join(', ')} and ${more} more`;
  if (shown.length <= 1) return shown.join('');
  return `${shown.slice(0, -1).join(', ')} and ${shown.at(-1)}`;
}

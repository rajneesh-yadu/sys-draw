import type { CodeModel, Finding, MethodModel } from '@/core';
import { defineRule } from '../../kit';
import {
  accessorOf,
  headerOf,
  isClassLike,
  list,
  methodsOf,
  OBJECT_METHODS,
  reporter,
  ruleFixtures,
} from '../rule-kit';

const meta = { id: 'rule.god-class', severity: 'warn' } as const;
const report = reporter(meta);

const MAX_METHODS = 20;
const MAX_FIELDS = 15;
const MAX_DEPENDENCIES = 8;

/** Groups of methods linked by a shared field or a call (LCOM4). */
function groups(fqn: string, methods: MethodModel[]): MethodModel[][] {
  const parent = methods.map((_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i]!)));
  const join = (a: number, b: number) => {
    parent[find(a)] = find(b);
  };
  methods.forEach((a, i) =>
    methods.forEach((b, j) => {
      if (j <= i) return;
      const shared = a.body!.uses.some((f) => b.body!.uses.includes(f));
      const calls = a.calls.includes(`${fqn}.${b.name}`) || b.calls.includes(`${fqn}.${a.name}`);
      if (shared || calls) join(i, j);
    }),
  );
  const out = new Map<number, MethodModel[]>();
  methods.forEach((m, i) => out.set(find(i), [...(out.get(find(i)) ?? []), m]));
  return [...out.values()];
}

/**
 * Enums, records and exceptions are values a class passes around, not collaborators: they don't
 * count as dependencies (J15: a parking lot returning tickets and receipts is not a god class).
 */
function isValueType(model: CodeModel, fqn: string): boolean {
  const t = model.types.find((x) => x.fqn === fqn);
  if (/(Exception|Error)$/.test(t?.name ?? fqn)) return true;
  return t?.kind === 'enum' || t?.kind === 'record';
}

function check(model: CodeModel): Finding[] {
  const out: Finding[] = [];
  for (const t of model.types) {
    if (!isClassLike(t)) continue;
    const ms = methodsOf(t).filter(
      (m) =>
        m.body &&
        !m.static &&
        !accessorOf(t, m) &&
        !OBJECT_METHODS.has(m.name) &&
        m.name !== 'main',
    );
    const fields = t.fields.filter((f) => !f.static);
    const deps = new Set(
      model.relations
        .filter(
          (r) =>
            r.from === t.fqn &&
            r.kind !== 'inheritance' &&
            r.kind !== 'realization' &&
            !isValueType(model, r.to),
        )
        .map((r) => r.to),
    );
    // only methods that touch state or each other count for cohesion
    const linked = ms.filter((m) => m.body!.uses.length > 0);
    const parts = groups(t.fqn, linked);
    const reasons: string[] = [];
    if (linked.length >= 6 && parts.length >= 3) {
      const shown = parts
        .slice(0, 4)
        .map(
          (g) =>
            `{${list(
              g.map((m) => m.name),
              3,
            )}}`,
        )
        .join(' ');
      reasons.push(`its methods fall into ${parts.length} groups that share no fields: ${shown}`);
    }
    if (ms.length > MAX_METHODS) reasons.push(`it has ${ms.length} methods`);
    if (fields.length > MAX_FIELDS) reasons.push(`it has ${fields.length} fields`);
    if (deps.size >= MAX_DEPENDENCIES) reasons.push(`it depends on ${deps.size} other classes`);
    if (reasons.length === 0) continue;
    out.push(
      report({
        message: `${t.name} does too much: ${reasons.join('; ')}. Each group is a separate responsibility; split it into its own class.`,
        file: t.file,
        range: headerOf(t.range),
        types: [t.fqn],
      }),
    );
  }
  return out;
}

export const godClass = defineRule({
  ...meta,
  title: 'God class',
  principle: 'SRP',
  check,
  explain:
    'A class with many unrelated groups of methods and fields (low cohesion), or very many members and dependencies, has several reasons to change. Changes for one job risk breaking the others.',
  fixHint:
    'Find the groups of methods that use the same fields and move each group, with its fields, into its own class. The original class can keep a reference to each and delegate.',
  fixtures: ruleFixtures(
    import.meta.glob('./files/failing/**/*.java', {
      query: '?raw',
      import: 'default',
      eager: true,
    }),
    import.meta.glob('./files/passing/**/*.java', {
      query: '?raw',
      import: 'default',
      eager: true,
    }),
    ['ops/ParkingManager.java:6'],
  ),
});

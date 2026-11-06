import type { CodeModel, Finding, TypeModel } from '@/core';
import { defineRule } from '../../kit';
import {
  headerOf,
  isClassLike,
  isMutableContainer,
  methodsOf,
  overridden,
  reporter,
  ruleFixtures,
  simple,
  splitCall,
  subtypesOf,
  typeIndex,
} from '../rule-kit';

const meta = { id: 'rule.inheritance-for-reuse', severity: 'info' } as const;
const report = reporter(meta);

/** Levels of board classes above which a hierarchy counts as deep. */
const MAX_LEVELS = 3;

function check(model: CodeModel): Finding[] {
  const out: Finding[] = [];
  const idx = typeIndex(model);
  for (const t of model.types) {
    if (!isClassLike(t)) continue;
    // 1. deep hierarchy, reported once at each leaf
    const chain: TypeModel[] = [];
    for (let p = t.extends ? idx.get(t.extends) : undefined; p && !chain.includes(p);) {
      chain.push(p);
      p = p.extends ? idx.get(p.extends) : undefined;
    }
    const leaf = !subtypesOf(model, t.fqn).some((s) => s.extends === t.fqn);
    if (leaf && chain.length + 1 > MAX_LEVELS) {
      out.push(
        report({
          message: `${t.name} is ${chain.length + 1} levels deep (${[t, ...chain].map((x) => x.name).join(' → ')}): a change near the top ripples through every level, and ${t.name} inherits behaviour it may not want. Prefer composing small parts.`,
          file: t.file,
          range: headerOf(t.range),
          types: [t.fqn, ...chain.map((x) => x.fqn)],
        }),
      );
    }
    // 2. extending a JDK collection to reuse its storage
    if (t.extends && !idx.has(t.extends) && isMutableContainer(t.extends)) {
      out.push(
        report({
          message: `${t.name} extends ${t.extends} to reuse its storage, so it also inherits every public ${simple(t.extends)} method (add(int, E), remove, clear…) and callers can bypass ${t.name}'s own rules. Keep the ${simple(t.extends)} in a private field and expose only what ${t.name} needs.`,
          file: t.file,
          range: headerOf(t.range),
          types: [t.fqn],
        }),
      );
      continue;
    }
    // 3. a subclass that uses little of a concrete parent
    const parent = t.extends ? idx.get(t.extends) : undefined;
    if (!parent || parent.kind !== 'class') continue;
    const inherited = methodsOf(parent).filter((m) => !m.static && m.visibility !== 'private');
    if (inherited.length < 4) continue;
    const own = methodsOf(t);
    if (own.some((m) => overridden(model, t, m)?.owner.fqn === parent.fqn)) continue;
    const used = new Set(
      own.flatMap((m) =>
        m.calls
          .map(splitCall)
          .filter((c) => c.owner === parent.fqn)
          .map((c) => c.method),
      ),
    );
    if (used.size > 1) continue;
    out.push(
      report({
        message: `${t.name} extends ${parent.name} but overrides nothing and calls ${used.size} of its ${inherited.length} methods: it inherits for reuse, not because it is a ${parent.name}. Use a ${parent.name} field (composition) instead.`,
        file: t.file,
        range: headerOf(t.range),
        types: [t.fqn, parent.fqn],
      }),
    );
  }
  return out;
}

export const inheritanceForReuse = defineRule({
  ...meta,
  title: 'Inheritance for reuse',
  principle: 'oop',
  check,
  explain:
    'Inheritance should model "is a": the subclass can stand in for the parent. Deep hierarchies, and subclasses that inherit only to reuse a few methods or a collection\'s storage, couple classes tightly and expose methods that do not belong.',
  fixHint:
    'Favour composition: keep the reused object in a private field and delegate the few calls you need. Keep hierarchies shallow (an interface plus one level of implementations).',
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
    ['garage/SportsCar.java:3', 'garage/History.java:5'],
  ),
});

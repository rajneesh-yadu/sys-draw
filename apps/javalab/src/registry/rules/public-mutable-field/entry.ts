import type { CodeModel, Finding } from '@/core';
import { defineRule } from '../../kit';
import { isMutableContainer, methodsOf, reporter, ruleFixtures } from '../rule-kit';

const meta = { id: 'rule.public-mutable-field', severity: 'warn' } as const;
const report = reporter(meta);

const copyOf = (type: string) =>
  /\[\]$/.test(type)
    ? 'a copy (clone())'
    : /Map\b/.test(type)
      ? 'Map.copyOf(…) or Collections.unmodifiableMap(…)'
      : /Set\b/.test(type)
        ? 'Set.copyOf(…) or Collections.unmodifiableSet(…)'
        : 'List.copyOf(…) or Collections.unmodifiableList(…)';

function check(model: CodeModel): Finding[] {
  const out: Finding[] = [];
  for (const t of model.types) {
    if (t.kind === 'interface' || t.kind === 'record') continue;
    for (const f of t.fields) {
      if (f.final || f.visibility !== 'public') continue;
      out.push(
        report({
          message: `${t.name}.${f.name} is public and not final: any code can change it without ${t.name} knowing, so the class can't protect its own rules.`,
          file: t.file,
          range: f.range,
          types: [t.fqn],
        }),
      );
    }
    for (const m of methodsOf(t)) {
      if (m.visibility === 'private' || !m.body) continue;
      for (const name of m.body.returnsFields) {
        const f = t.fields.find((x) => x.name === name);
        if (!f || f.static || !isMutableContainer(f.type)) continue;
        out.push(
          report({
            message: `${t.name}.${m.name}() returns the internal ${f.type} ${f.name}: callers can add or remove items behind ${t.name}'s back. Return ${copyOf(f.type)} instead.`,
            file: t.file,
            range: m.range,
            types: [t.fqn],
          }),
        );
      }
    }
  }
  return out;
}

export const publicMutableField = defineRule({
  ...meta,
  title: 'Public mutable field',
  principle: 'encapsulation',
  check,
  explain:
    'Encapsulation: an object should be the only one that changes its state. Public non-final fields, and getters that hand out the internal collection, let other code change that state directly.',
  fixHint:
    'Make the field private (and final if it never changes), change it through methods that check the rules, and return unmodifiable views or copies of collections.',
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
    ['parking/ParkingSpot.java:4', 'parking/ParkingSpot.java:5', 'parking/ParkingLot.java:9'],
  ),
});

import type { CodeModel, Finding } from '@/core';
import { defineRule } from '../../kit';
import { reporter, ruleFixtures } from '../rule-kit';

const meta = { id: 'rule.equals-without-hashcode', severity: 'error' } as const;
const report = reporter(meta);

function check(model: CodeModel): Finding[] {
  const out: Finding[] = [];
  for (const t of model.types) {
    if (t.kind === 'interface') continue;
    const eq = t.methods.find((m) => !m.static && m.name === 'equals' && m.params.length === 1);
    const hc = t.methods.find((m) => !m.static && m.name === 'hashCode' && m.params.length === 0);
    if (eq && !hc) {
      out.push(
        report({
          message: `${t.name} overrides equals() but not hashCode(): two equal ${t.name} objects get different hash codes, so a HashMap or HashSet won't find them.`,
          file: t.file,
          range: eq.range,
          types: [t.fqn],
        }),
      );
    } else if (hc && !eq) {
      out.push(
        report({
          message: `${t.name} overrides hashCode() but not equals(): equal-looking objects are still compared by identity, so the custom hash code buys nothing.`,
          file: t.file,
          range: hc.range,
          types: [t.fqn],
        }),
      );
    }
  }
  return out;
}

export const equalsWithoutHashcode = defineRule({
  ...meta,
  title: 'equals without hashCode',
  principle: 'java',
  check,
  explain:
    'The contract of Object says equal objects must have equal hash codes. Hash-based collections look in the bucket of the hash code first, so breaking the contract makes equal keys invisible.',
  fixHint:
    'Override both, from the same fields (Objects.equals / Objects.hash), or make the class a record, which generates both.',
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
    ['money/Money.java:12', 'money/Point.java:12'],
  ),
});

import type { CodeModel, Finding } from '@/core';
import { defineRule } from '../../kit';
import { isClassLike, overridden, reporter, ruleFixtures } from '../rule-kit';

const meta = { id: 'rule.refused-bequest', severity: 'warn' } as const;
const report = reporter(meta);

function check(model: CodeModel): Finding[] {
  const out: Finding[] = [];
  for (const t of model.types) {
    if (!isClassLike(t) && t.kind !== 'enum' && t.kind !== 'record') continue;
    for (const m of t.methods) {
      const b = m.body;
      if (!b) continue;
      const sup = overridden(model, t, m);
      if (!sup) continue;
      const parent = `${sup.owner.name}.${sup.method.name}()`;
      if (b.throwsUnsupported) {
        out.push(
          report({
            message: `${t.name}.${m.name}() overrides ${parent} but throws UnsupportedOperationException: code written for a ${sup.owner.name} breaks when it gets a ${t.name}. ${t.name} is not really a ${sup.owner.name} here.`,
            file: t.file,
            range: m.range,
            types: [t.fqn, sup.owner.fqn],
          }),
        );
      } else if (
        b.statements === 0 &&
        !sup.method.abstract &&
        (sup.method.body?.statements ?? 0) > 0
      ) {
        out.push(
          report({
            message: `${t.name}.${m.name}() overrides ${parent} with an empty body, silently dropping what the parent promises to do.`,
            file: t.file,
            range: m.range,
            types: [t.fqn, sup.owner.fqn],
          }),
        );
      }
    }
  }
  return out;
}

export const refusedBequest = defineRule({
  ...meta,
  title: 'Refused bequest',
  principle: 'LSP',
  check,
  explain:
    "Liskov substitution: a subtype must work everywhere its parent works. An override that throws UnsupportedOperationException or empties the parent's behaviour means callers must know which subtype they have.",
  fixHint:
    'Rethink the hierarchy: move the refused method into a narrower parent or interface that only the types able to do it implement, or use composition instead of inheritance.',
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
    ['birds/Penguin.java:4', 'birds/Ostrich.java:4'],
  ),
});

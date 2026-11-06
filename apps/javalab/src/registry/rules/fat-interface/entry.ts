import type { CodeModel, Finding } from '@/core';
import { defineRule } from '../../kit';
import { headerOf, isClassLike, list, reporter, ruleFixtures, subtypesOf } from '../rule-kit';

const meta = { id: 'rule.fat-interface', severity: 'warn' } as const;
const report = reporter(meta);

/** An implementer that leaves this many of the interface's methods empty refuses part of it. */
const EMPTY_LIMIT = 2;

function check(model: CodeModel): Finding[] {
  const out: Finding[] = [];
  for (const i of model.types) {
    if (i.kind !== 'interface') continue;
    const abstract = i.methods.filter((m) => m.abstract);
    if (abstract.length < 3) continue;
    const refusing: { name: string; fqn: string; methods: string[] }[] = [];
    for (const c of subtypesOf(model, i.fqn)) {
      if (!isClassLike(c) && c.kind !== 'enum' && c.kind !== 'record') continue;
      const empty = abstract.filter((am) => {
        const impl = c.methods.find(
          (m) => m.name === am.name && m.params.length === am.params.length && m.body,
        );
        return impl?.body && (impl.body.trivial || impl.body.throwsUnsupported);
      });
      if (empty.length >= EMPTY_LIMIT) {
        refusing.push({ name: c.name, fqn: c.fqn, methods: empty.map((m) => `${m.name}()`) });
      }
    }
    if (refusing.length === 0) continue;
    const who = refusing.map((r) => `${r.name} leaves ${list(r.methods)} empty`).join('; ');
    out.push(
      report({
        message: `${i.name} has ${abstract.length} methods but ${who}. Clients that need only part of ${i.name} still depend on all of it.`,
        file: i.file,
        range: headerOf(i.range),
        types: [i.fqn, ...refusing.map((r) => r.fqn)],
      }),
    );
  }
  return out;
}

export const fatInterface = defineRule({
  ...meta,
  title: 'Fat interface',
  principle: 'ISP',
  check,
  explain:
    'Interface segregation: no class should be forced to implement methods it cannot use. When implementers leave several methods empty (or throw), the interface bundles roles that belong apart.',
  fixHint:
    'Split the interface into smaller role interfaces (Workable, Feedable…) and let each class implement only the ones it supports.',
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
    ['staff/Worker.java:3'],
  ),
});

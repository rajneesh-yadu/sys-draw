import type { CodeModel, Finding } from '@/core';
import { defineRule } from '../../kit';
import { ctorsOf, isClassLike, reporter, ruleFixtures, simple } from '../rule-kit';

const meta = { id: 'rule.unsafe-singleton', severity: 'error' } as const;
const report = reporter(meta);

function check(model: CodeModel): Finding[] {
  const out: Finding[] = [];
  for (const t of model.types) {
    if (!isClassLike(t)) continue;
    const ctors = ctorsOf(t);
    if (ctors.length === 0 || ctors.some((c) => c.visibility !== 'private')) continue;
    const selves = t.fields.filter((f) => f.static && simple(f.type) === t.name);
    if (selves.length === 0) continue;
    for (const m of t.methods) {
      if (!m.static || !m.body || simple(m.returns) !== t.name) continue;
      const lazy = selves.filter((f) => m.body!.lazyInit.includes(f.name));
      if (lazy.length === 0 || m.body.synchronized) continue;
      const field = lazy[0]!;
      if (m.body.lockBlocks > 0) {
        if (field.volatile) continue;
        out.push(
          report({
            message: `${t.name}.${m.name}() uses double-checked locking but ${field.name} is not volatile: another thread can see the reference before the constructor has finished and use a half-built ${t.name}.`,
            file: t.file,
            range: m.range,
            types: [t.fqn],
          }),
        );
        continue;
      }
      out.push(
        report({
          message: `${t.name}.${m.name}() creates the instance lazily without synchronisation: two threads can both see ${field.name} == null and create two ${t.name} objects.`,
          file: t.file,
          range: m.range,
          types: [t.fqn],
        }),
      );
    }
  }
  return out;
}

export const unsafeSingleton = defineRule({
  ...meta,
  title: 'Unsafe lazy singleton',
  principle: 'java',
  check,
  explain:
    'A lazy singleton checks "instance == null" and then creates it. Without synchronisation two threads can interleave between the check and the assignment, and without volatile the double-checked version can publish a partly constructed object.',
  fixHint:
    "Use the initialization-on-demand holder idiom (a private static nested Holder class) or an enum with one constant. Both are lazy and thread-safe by the JVM's class-initialization rules.",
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
    ['config/AppConfig.java:8', 'config/Registry.java:8'],
  ),
});

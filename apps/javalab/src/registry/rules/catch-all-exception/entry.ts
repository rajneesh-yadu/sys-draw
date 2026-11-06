import type { CodeModel, Finding } from '@/core';
import { defineRule } from '../../kit';
import { reporter, ruleFixtures, simple } from '../rule-kit';

const meta = { id: 'rule.catch-all-exception', severity: 'warn' } as const;
const report = reporter(meta);

const CATCH_ALL = new Set(['Exception', 'Throwable', 'RuntimeException']);

function check(model: CodeModel): Finding[] {
  const out: Finding[] = [];
  for (const t of model.types) {
    for (const m of t.methods) {
      for (const c of m.body?.catches ?? []) {
        const broad = c.types.find((x) => CATCH_ALL.has(simple(x)));
        if (!broad || c.rethrows) continue;
        out.push(
          report({
            message: c.empty
              ? `${t.name}.${m.name}() catches ${simple(broad)} and does nothing: every failure, including bugs like NullPointerException, disappears without a trace.`
              : `${t.name}.${m.name}() catches ${simple(broad)} and carries on: bugs and real failures are handled the same way, and the caller never learns something went wrong.`,
            file: t.file,
            range: c.range,
            types: [t.fqn],
          }),
        );
      }
    }
  }
  return out;
}

export const catchAllException = defineRule({
  ...meta,
  title: 'Catch-all exception',
  principle: 'java',
  check,
  explain:
    'catch (Exception e) also catches programming errors (NullPointerException, IllegalStateException…). Swallowing it hides bugs and leaves the program running in a broken state.',
  fixHint:
    'Catch only the specific exceptions you can handle (IOException, a domain exception), and rethrow or wrap anything else. If you must catch broadly at a boundary, log it and rethrow.',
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
    ['io/Importer.java:10', 'io/Importer.java:17'],
  ),
});

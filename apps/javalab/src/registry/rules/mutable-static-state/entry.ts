import type { CodeModel, Finding } from '@/core';
import { defineRule } from '../../kit';
import { isMutableContainer, list, reporter, ruleFixtures } from '../rule-kit';

const meta = { id: 'rule.mutable-static-state', severity: 'warn' } as const;
const report = reporter(meta);

function check(model: CodeModel): Finding[] {
  const out: Finding[] = [];
  for (const t of model.types) {
    if (t.kind === 'interface') continue;
    for (const f of t.fields) {
      if (!f.static) continue;
      if (f.final && !isMutableContainer(f.type)) continue;
      const writers = t.methods.filter((m) => !m.static && m.body?.writes.includes(f.name));
      if (writers.length === 0) continue;
      const names = list(writers.map((m) => `${m.name}()`));
      out.push(
        report({
          message: f.final
            ? `${t.name}.${f.name} is a static ${f.type} filled by instance methods (${names}): every ${t.name} shares it, it grows for the life of the program (a classic memory leak) and threads race on it.`
            : `${t.name}.${f.name} is static and changed by instance methods (${names}): every ${t.name} object shares one value, so two instances overwrite each other and threads race on it.`,
          file: t.file,
          range: f.range,
          types: [t.fqn],
        }),
      );
    }
  }
  return out;
}

export const mutableStaticState = defineRule({
  ...meta,
  title: 'Mutable static state',
  principle: 'java',
  check,
  explain:
    'A static field is one global variable shared by every instance and every thread. When instance methods change it, objects stop being independent: tests interfere with each other, two lots share one counter and concurrent updates are lost.',
  fixHint:
    'Make it an instance field (pass shared state in through the constructor), or keep truly global counters thread-safe (AtomicInteger) and immutable constants final.',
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
    ['parking/ParkingLot.java:7', 'parking/ParkingLot.java:8'],
  ),
});

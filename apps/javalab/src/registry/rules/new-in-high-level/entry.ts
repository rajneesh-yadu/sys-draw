import type { CodeModel, Finding, Range, TypeModel } from '@/core';
import { defineRule } from '../../kit';
import { isClassLike, methodsOf, reporter, ruleFixtures, typeIndex } from '../rule-kit';

const meta = { id: 'rule.new-in-high-level', severity: 'warn' } as const;
const report = reporter(meta);

/** Classes that hold policy (use cases), by naming convention. */
const HIGH_LEVEL =
  /(Service|Controller|Manager|UseCase|Facade|Handler|Processor|Orchestrator|Saga|Coordinator|Engine)$/;
/** Infrastructure detail a high-level class should receive, not build. */
const LOW_LEVEL =
  /(Repository|Repo|Dao|DAO|Client|Gateway|Adapter|Store|Sender|Publisher|Notifier|Mailer|Api|Connection|Cache)$/;

function abstractionOf(model: CodeModel, x: TypeModel): TypeModel | undefined {
  const idx = typeIndex(model);
  return [...x.implements, ...(x.extends ? [x.extends] : [])]
    .map((n) => idx.get(n))
    .find((s) => s && (s.kind === 'interface' || s.kind === 'abstract'));
}

function check(model: CodeModel): Finding[] {
  const out: Finding[] = [];
  const idx = typeIndex(model);
  for (const t of model.types) {
    if (!isClassLike(t) || !HIGH_LEVEL.test(t.name)) continue;
    const seen = new Set<string>();
    const flag = (x: TypeModel | undefined, range: Range) => {
      if (!x || seen.has(x.fqn) || x.fqn === t.fqn || !isClassLike(x) || x.kind === 'abstract')
        return;
      if (/(Exception|Error)$/.test(x.name)) return;
      const abs = abstractionOf(model, x);
      if (!abs && !LOW_LEVEL.test(x.name)) return;
      seen.add(x.fqn);
      const instead = abs
        ? `Depend on ${abs.name} and take it as a constructor parameter.`
        : `Put an interface in front of ${x.name} and take it as a constructor parameter.`;
      out.push(
        report({
          message: `${t.name} creates ${x.name} with new: the high-level class is tied to a concrete detail and can't be tested with a fake. ${instead}`,
          file: t.file,
          range,
          types: [t.fqn, x.fqn, ...(abs ? [abs.fqn] : [])],
        }),
      );
    };
    // `private final Repo repo = new SqlRepo();`
    for (const r of model.relations) {
      if (r.from !== t.fqn || r.kind !== 'composition') continue;
      const field = t.fields.find((f) => f.name === r.label);
      if (field) flag(idx.get(r.to), field.range);
    }
    for (const m of methodsOf(t).concat(
      t.methods.filter((m) => m.returns === '' && m.name === t.name),
    )) {
      if (m.static && m.name === 'main') continue;
      for (const name of m.instantiates) flag(idx.get(name), m.range);
    }
  }
  return out;
}

export const newInHighLevel = defineRule({
  ...meta,
  title: 'new in high-level class',
  principle: 'DIP',
  check,
  explain:
    'Dependency inversion: high-level policy (services, controllers, use cases) should depend on abstractions, not on the concrete repositories and clients it uses. Creating them with new hard-wires the detail.',
  fixHint:
    'Declare the dependency as an interface type, accept it in the constructor, and let a composition root (Main, a factory or a DI container) create the concrete class.',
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
    ['shop/OrderService.java:4', 'shop/OrderService.java:6'],
  ),
});

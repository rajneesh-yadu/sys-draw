import type { CodeModel, Finding, TypeModel } from '@/core';
import { defineRule } from '../../kit';
import { list, reporter, ruleFixtures, simple, typeIndex } from '../rule-kit';

const meta = { id: 'rule.switch-on-type', severity: 'warn' } as const;
const report = reporter(meta);

/** `vehicle.getType()`, `type`, `this.kind` … (the last name of the selector). */
const TYPEISH = /(type|kind|category|simplename)$/i;
const TYPE_ENUM = /(Type|Kind|Category)$/;
const lastName = (expr: string) => /([A-Za-z_$][\w$]*)(\(\))?$/.exec(expr)?.[1] ?? '';

/** A board enum named *Type / *Kind / *Category whose constants include at least two labels. */
function typeEnumOf(model: CodeModel, labels: string[]): TypeModel | undefined {
  const names = labels.map((l) => l.split('.').pop()!);
  return model.types.find(
    (t) =>
      t.kind === 'enum' &&
      TYPE_ENUM.test(t.name) &&
      names.filter((n) => t.fields.some((f) => f.static && f.name === n && f.type === t.name))
        .length >= 2,
  );
}

function check(model: CodeModel): Finding[] {
  const out: Finding[] = [];
  const idx = typeIndex(model);
  for (const t of model.types) {
    for (const m of t.methods) {
      const b = m.body;
      if (!b) continue;
      const where = `${t.name}.${m.name}()`;
      for (const sw of b.switches) {
        const byPattern = sw.patterns.length >= 2;
        const en = sw.labels.length >= 2 ? typeEnumOf(model, sw.labels) : undefined;
        const byLabel = sw.labels.length >= 2 && (TYPEISH.test(lastName(sw.selector)) || !!en);
        if (!byPattern && !byLabel) continue;
        if (en && en.fqn === t.fqn) continue; // an enum switching on itself
        const cases = byPattern ? sw.patterns : sw.labels.map((l) => l.split('.').pop()!);
        const boardTypes = sw.patterns.map(
          (p) => idx.get(p)?.fqn ?? model.types.find((x) => x.name === simple(p))?.fqn,
        );
        out.push(
          report({
            message: `${where} switches on ${sw.selector || 'a type'} (${list(cases)}): every new type means editing this method. Give each type its own class behind one interface (Strategy) and call it instead.`,
            file: t.file,
            range: sw.range,
            types: [t.fqn, ...(en ? [en.fqn] : []), ...boardTypes.filter((x): x is string => !!x)],
            suggestPattern: 'pattern.strategy',
          }),
        );
      }
      for (const tt of b.typeTests) {
        const en = tt.kind === 'equals' ? typeEnumOf(model, tt.tests) : undefined;
        if (tt.kind === 'equals' && !en && !TYPEISH.test(lastName(tt.subject))) continue;
        const shown = tt.tests.map((x) => (tt.kind === 'equals' ? x.split('.').pop()! : simple(x)));
        const boardTypes =
          tt.kind === 'instanceof'
            ? tt.tests.map((x) => model.types.find((y) => y.name === simple(x))?.fqn)
            : [];
        out.push(
          report({
            message:
              tt.kind === 'instanceof'
                ? `${where} checks ${tt.subject} instanceof ${list(shown)} in an if-else chain: every new subtype means editing this method. Move the varying code into the subtypes (polymorphism) or a Strategy.`
                : `${where} compares ${tt.subject} with ${list(shown)} in an if-else chain: every new type means editing this method. Give each type its own class behind one interface (Strategy).`,
            file: t.file,
            range: tt.range,
            types: [t.fqn, ...(en ? [en.fqn] : []), ...boardTypes.filter((x): x is string => !!x)],
            suggestPattern: 'pattern.strategy',
          }),
        );
      }
    }
  }
  return out;
}

export const switchOnType = defineRule({
  ...meta,
  title: 'Switch on type',
  principle: 'OCP',
  check,
  explain:
    'A switch or if-else chain on a type field (or on instanceof) must be edited every time a new type is added, so the class is not closed for modification.',
  fixHint:
    'Move each branch into its own class behind a shared interface and call it polymorphically.',
  suggestPattern: 'pattern.strategy',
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
    ['parking/FeeCalculator.java:5', 'parking/FeeCalculator.java:18'],
  ),
});

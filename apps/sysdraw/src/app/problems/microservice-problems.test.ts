/**
 * M04 — the four microservice problems. Done-when: "problems' reference designs pass": each
 * reference, simulated on its preset, has no finding from any M04 rule or any rule in its rubric
 * (design rules need the result, so this goes beyond references.test.ts, which checks security
 * rules only). Every debug variant trips the rule it names, and the saga / outbox references feed
 * the M03 transaction timeline.
 */
import { describe, expect, it } from 'vitest';
import { simulate } from '@/engine';
import { findProblem, listProblems } from '@/problems';
import { registry, type RuleDefinition } from '@/registry';

const M04_PROBLEMS = [
  'problem.order-saga',
  'problem.food-delivery',
  'problem.payments-outbox',
  'problem.monolith-strangler',
];
const M04_RULES = [
  'rule.shared-database',
  'rule.distributed-monolith',
  'rule.chatty-services',
  'rule.no-dlq-on-consumer',
  'rule.non-idempotent-retried-writes',
  'rule.missing-timeouts',
  'rule.cyclic-service-dependencies',
];

const problem = (id: string) => findProblem(registry, id)!;
const findings = (
  id: string,
  ruleIds: readonly string[],
  graph = problem(id).referenceSolutions[0]!,
) => {
  const p = problem(id);
  const result = simulate({ graph, scenario: p.scenario, providerId: 'generic' }, registry);
  const ctx = {
    graph,
    scenario: p.scenario,
    result,
    components: { get: (x: string) => registry.get(x, 'component') },
    protocols: { get: (x: string) => registry.get(x, 'protocol') },
  };
  return ruleIds.flatMap((r) => (registry.require(r, 'rule') as RuleDefinition).check(ctx));
};

describe('M04 microservice problems', () => {
  it('ship as four problems tagged microservices, each with two debug variants', () => {
    const tagged = listProblems(registry).filter((p) => p.tags.includes('microservices'));
    expect(tagged.map((p) => p.id).sort()).toEqual([...M04_PROBLEMS].sort());
    for (const id of M04_PROBLEMS) expect(problem(id).debugVariants, id).toHaveLength(2);
  });

  it('together exercise every M04 rule in their rubrics', () => {
    const used = new Set(
      M04_PROBLEMS.flatMap((id) => problem(id).rubric.flatMap((r) => (r.ruleId ? [r.ruleId] : []))),
    );
    for (const r of M04_RULES) expect(used.has(r), r).toBe(true);
  });

  describe.each(M04_PROBLEMS)('%s', (id) => {
    it('the reference passes every M04 rule and every rubric rule after a simulation', () => {
      const rubric = problem(id).rubric.flatMap((r) => (r.ruleId ? [r.ruleId] : []));
      const ids = [...new Set([...M04_RULES, ...rubric])];
      expect(findings(id, ids).map((f) => `${f.ruleId}: ${f.title}`)).toEqual([]);
    });

    it('each debug variant trips the rules it must clear', () => {
      for (const v of problem(id).debugVariants) {
        const rules = v.fixedWhenRulesPass ?? [];
        expect(rules.length, v.id).toBeGreaterThan(0);
        for (const r of rules)
          expect(findings(id, [r], v.graph).length, `${v.id}: ${r}`).toBeGreaterThan(0);
      }
    });
  });

  it('the saga and outbox references produce M03 transaction timelines', () => {
    for (const [id, kind] of [
      ['problem.order-saga', 'step'],
      ['problem.payments-outbox', 'outbox-relay'],
    ] as const) {
      const p = problem(id);
      const r = simulate(
        { graph: p.referenceSolutions[0]!, scenario: p.scenario, providerId: 'generic' },
        registry,
      );
      const kinds = (r.transactions ?? []).flatMap((t) =>
        t.runs.flatMap((run) => run.spans.map((s) => s.kind)),
      );
      expect(kinds, id).toContain(kind);
    }
  });
});

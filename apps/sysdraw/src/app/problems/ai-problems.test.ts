/**
 * Phase 4 — the four AI Engineering HLD problems.
 * Verifies every AI reference design simulates cleanly with zero findings on all 6 AI rules and
 * its rubric rules, and every debug variant trips the target AI review rule(s).
 */
import { describe, expect, it } from 'vitest';
import { simulate } from '@/engine';
import { findProblem, listProblems } from '@/problems';
import { registry, type RuleDefinition } from '@/registry';

const AI_PROBLEMS = [
  'problem.ai-enterprise-rag',
  'problem.ai-agentic-copilot',
  'problem.ai-llm-gateway',
  'problem.ai-doc-eval-pipeline',
];

const AI_RULES = [
  'rule.ai-missing-guardrails',
  'rule.ai-unbounded-agent',
  'rule.ai-rag-no-rbac',
  'rule.ai-rag-no-rerank-or-hybrid',
  'rule.ai-hot-path-no-cache-or-stream',
  'rule.ai-single-provider-spof',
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

describe('Phase 4 AI Engineering HLD problems', () => {
  it('ships four problems tagged ai, each with two debug variants', () => {
    const tagged = listProblems(registry).filter((p) => p.tags.includes('ai'));
    expect(tagged.map((p) => p.id).sort()).toEqual([...AI_PROBLEMS].sort());
    for (const id of AI_PROBLEMS) expect(problem(id).debugVariants, id).toHaveLength(2);
  });

  it('together exercise every AI review rule in their rubrics', () => {
    const used = new Set(
      AI_PROBLEMS.flatMap((id) => problem(id).rubric.flatMap((r) => (r.ruleId ? [r.ruleId] : []))),
    );
    for (const r of AI_RULES) expect(used.has(r), r).toBe(true);
  });

  describe.each(AI_PROBLEMS)('%s', (id) => {
    it('reference passes every AI rule and every rubric rule after simulation', () => {
      const rubric = problem(id).rubric.flatMap((r) => (r.ruleId ? [r.ruleId] : []));
      const ids = [...new Set([...AI_RULES, ...rubric])];
      expect(findings(id, ids).map((f) => `${f.ruleId}: ${f.title}`)).toEqual([]);
    });

    it('each debug variant trips the target rules it must fix', () => {
      for (const v of problem(id).debugVariants) {
        const rules = v.fixedWhenRulesPass ?? [];
        expect(rules.length, v.id).toBeGreaterThan(0);
        for (const r of rules) {
          expect(findings(id, [r], v.graph).length, `${v.id}: ${r}`).toBeGreaterThan(0);
        }
      }
    });
  });
});

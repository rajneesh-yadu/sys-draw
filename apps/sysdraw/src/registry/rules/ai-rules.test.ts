import { describe, expect, it } from 'vitest';
import type { Graph, SimResult } from '@/core';
import { registry, type RuleContext, type RuleDefinition } from '../index';
import { design, nodeId, STACK } from '../problems/kit';

function runRule(id: string, graph: Graph, result?: SimResult) {
  const rule = registry.require(id, 'rule') as RuleDefinition;
  const ctx: RuleContext = {
    graph,
    ...(result ? { result } : {}),
    components: { get: (x) => registry.get(x, 'component') },
    protocols: { get: (x) => registry.get(x, 'protocol') },
  };
  return { rule, ctx, findings: rule.check(ctx) };
}

describe('AI Engineering review rules (Phase 4)', () => {
  it('rule.ai-missing-guardrails flags unguarded LLM API and clears with blocking guardrails', () => {
    const unguarded = design()
      .node('api', 'compute.app-server', 'RAG API', [0, 0], { type: 'small' })
      .node('llm', 'ai.llm-api', 'Hosted LLM', [1, 0], { type: 'managed' })
      .edge('api', 'llm', STACK.https)
      .build();
    const { rule, ctx, findings } = runRule('rule.ai-missing-guardrails', unguarded);
    expect(findings).toHaveLength(1);
    expect(rule.fix?.(ctx, findings[0]!)?.steps[0]?.kind).toBe('insertOnEdge');

    const guarded = design()
      .node('api', 'compute.app-server', 'RAG API', [0, 0], { type: 'small' })
      .node('guard', 'ai.guardrails', 'Guardrails', [1, 0], {
        type: 'managed',
        config: { piiRedaction: true, promptInjectionFilter: true, mode: 'block' },
      })
      .node('llm', 'ai.llm-api', 'Hosted LLM', [2, 0], { type: 'managed' })
      .edge('api', 'guard', STACK.https)
      .edge('guard', 'llm', STACK.https)
      .build();
    expect(runRule('rule.ai-missing-guardrails', guarded).findings).toEqual([]);
  });

  it('rule.ai-unbounded-agent flags high maxSteps or zero tokenBudget', () => {
    const bad = design()
      .node('agent', 'ai.agent-orchestrator', 'Copilot Agent', [0, 0], {
        type: 'medium',
        config: { maxSteps: 50, tokenBudget: 0 },
      })
      .build();
    const { rule, ctx, findings } = runRule('rule.ai-unbounded-agent', bad);
    expect(findings).toHaveLength(1);
    expect(rule.fix?.(ctx, findings[0]!)?.steps[0]).toMatchObject({
      kind: 'setNodeConfig',
      config: { maxSteps: 12, tokenBudget: 32_000 },
    });

    const good = design()
      .node('agent', 'ai.agent-orchestrator', 'Copilot Agent', [0, 0], {
        type: 'medium',
        config: { maxSteps: 8, tokenBudget: 24_000 },
      })
      .build();
    expect(runRule('rule.ai-unbounded-agent', good).findings).toEqual([]);
  });

  it('rule.ai-rag-no-rbac flags vector / hybrid stores with documentRbac = false', () => {
    const bad = design()
      .node('vdb', 'ai.vector-db', 'Policy Vectors', [0, 0], {
        type: 'mem-medium',
        config: { documentRbac: false },
      })
      .build();
    const { rule, ctx, findings } = runRule('rule.ai-rag-no-rbac', bad);
    expect(findings).toHaveLength(1);
    expect(rule.fix?.(ctx, findings[0]!)?.steps[0]).toMatchObject({
      kind: 'setNodeConfig',
      config: { documentRbac: true },
    });
  });

  it('rule.ai-rag-no-rerank-or-hybrid advises adding reranker or hybrid search', () => {
    const vectorOnly = design()
      .node('vdb', 'ai.vector-db', 'Vectors', [0, 0], { type: 'mem-medium' })
      .node('llm', 'ai.llm-api', 'LLM', [1, 0], { type: 'managed' })
      .build();
    expect(runRule('rule.ai-rag-no-rerank-or-hybrid', vectorOnly).findings).toHaveLength(1);

    const withReranker = design()
      .node('vdb', 'ai.vector-db', 'Vectors', [0, 0], { type: 'mem-medium' })
      .node('rerank', 'ai.reranker', 'Reranker', [1, 0], { type: 'small' })
      .node('llm', 'ai.llm-api', 'LLM', [2, 0], { type: 'managed' })
      .build();
    expect(runRule('rule.ai-rag-no-rerank-or-hybrid', withReranker).findings).toEqual([]);
  });

  it('rule.ai-hot-path-no-cache-or-stream flags high-RPS non-streaming LLM without semantic cache', () => {
    const hot = design()
      .node('client', 'client.app', 'Users', [0, 0], { type: 'browser' })
      .node('api', 'compute.app-server', 'API', [1, 0], { type: 'medium' })
      .node('llm', 'ai.llm-api', 'LLM', [2, 0], {
        type: 'managed',
        config: { streaming: false },
      })
      .edge('client', 'api', STACK.https)
      .edge('api', 'llm', STACK.https)
      .build();
    const fakeResult = {
      perNode: {
        [nodeId('llm')]: {
          utilization: 0.4,
          rpsIn: 45,
          rpsOut: 45,
          queueDepth: 0,
          latencyMs: { p50: 900, p95: 1100, p99: 1300 },
          errorRate: 0,
          costPerMonth: 500,
          explain: {},
        },
      },
      perEdge: {},
      perFlow: {},
      system: { rps: 45, availability: 0.999, costPerMonth: 600, bottlenecks: [] },
      findings: [],
    } as SimResult;

    const { rule, ctx, findings } = runRule('rule.ai-hot-path-no-cache-or-stream', hot, fakeResult);
    expect(findings).toHaveLength(1);
    expect(rule.fix?.(ctx, findings[0]!)?.steps[0]).toMatchObject({
      kind: 'setNodeConfig',
      config: { streaming: true },
    });
  });

  it('rule.ai-single-provider-spof flags direct LLM call or gateway with fallback disabled', () => {
    const direct = design()
      .node('api', 'compute.app-server', 'API', [0, 0], { type: 'small' })
      .node('llm', 'ai.llm-api', 'LLM', [1, 0], { type: 'managed' })
      .edge('api', 'llm', STACK.https)
      .build();
    expect(runRule('rule.ai-single-provider-spof', direct).findings).toHaveLength(1);

    const routed = design()
      .node('api', 'compute.app-server', 'API', [0, 0], { type: 'small' })
      .node('gw', 'ai.llm-gateway', 'LLM Gateway', [1, 0], {
        type: 'medium',
        config: { fallbackEnabled: true },
      })
      .node('llm', 'ai.llm-api', 'LLM', [2, 0], { type: 'managed' })
      .edge('api', 'gw', STACK.https)
      .edge('gw', 'llm', STACK.https)
      .build();
    expect(runRule('rule.ai-single-provider-spof', routed).findings).toEqual([]);
  });
});

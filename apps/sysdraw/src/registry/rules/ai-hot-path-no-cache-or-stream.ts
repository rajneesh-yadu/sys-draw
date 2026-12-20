/**
 * AI review rule: Synchronous high-RPS path to an LLM without semantic caching or token streaming.
 */
import type { Finding } from '@/core';
import { defineRule } from '../define';
import { incoming, metricsOf, requestPath } from '../design-tools';

const ID = 'rule.ai-hot-path-no-cache-or-stream';
const SEMANTIC_CACHE = 'ai.semantic-cache';
const HOT_LLM_RPS = 20;

export default defineRule({
  id: ID,
  title: 'High-RPS synchronous LLM call without semantic cache or streaming',
  category: 'performance',
  severity: 'warning',
  tags: ['ai', 'llm', 'latency', 'semantic-cache', 'sse', 'streaming'],
  appliesTo: { defIds: ['ai.llm-api', 'ai.gpu-inference'], needs: ['result'] },
  check: (ctx) => {
    const onPath = requestPath(ctx);
    const hasSemanticCache = ctx.graph.nodes.some((n) => n.defId === SEMANTIC_CACHE);
    const hasSseEdge = ctx.graph.edges.some((e) => e.protocolStack.includes('sse'));
    const out: Finding[] = [];

    for (const llm of ctx.graph.nodes) {
      if (llm.defId !== 'ai.llm-api' && llm.defId !== 'ai.gpu-inference') continue;
      if (!onPath.has(llm.id)) continue;
      const syncIn = incoming(ctx.graph, llm.id).filter((e) => e.sync);
      if (syncIn.length === 0) continue;

      const rpsIn = metricsOf(ctx, llm.id)?.rpsIn ?? 0;
      if (rpsIn < HOT_LLM_RPS) continue;

      const streamingDisabled = llm.defId === 'ai.llm-api' && llm.config.streaming === false;
      const isStreaming = !streamingDisabled && (hasSseEdge || llm.config.streaming === true);
      if (hasSemanticCache || isStreaming) continue;

      out.push({
        ruleId: ID,
        severity: 'warning',
        title: `"${llm.label}" serves ${Math.round(rpsIn)} req/s synchronously without cache or streaming`,
        message:
          'Blocking synchronous users on full 1–3 s LLM completions without SSE streaming or a semantic cache hurts perceived latency and drives unnecessary token spend.',
        targetIds: [llm.id, syncIn[0]!.id],
        fix: 'Enable SSE token streaming to cut perceived latency to TTFT and add a tenant-scoped Semantic Cache for repeated prompts.',
      });
    }
    return out;
  },
  fix: (ctx, finding) => {
    const llm = ctx.graph.nodes.find((n) => n.id === finding.targetIds[0]);
    if (!llm) return undefined;
    if (llm.defId === 'ai.llm-api' && llm.config.streaming === false) {
      return {
        label: `Enable SSE token streaming on ${llm.label}`,
        steps: [{ kind: 'setNodeConfig', nodeId: llm.id, config: { streaming: true } }],
      };
    }
    const edge = ctx.graph.edges.find((e) => e.id === finding.targetIds[1]);
    if (!edge || !ctx.components.get(SEMANTIC_CACHE)) return undefined;
    return {
      label: 'Add a Semantic Cache on the caller path',
      steps: [
        {
          kind: 'addNode',
          defId: SEMANTIC_CACHE,
          label: 'Semantic Cache',
          near: edge.source,
          connectFrom: [edge.source],
        },
      ],
    };
  },
  docs: {
    summary:
      'Flags high-throughput synchronous LLM paths (≥ 20 req/s) that lack both SSE token streaming and a Semantic Cache.',
    why: 'LLM completions take ~1–3 seconds and cost orders of magnitude more per request than database queries. Streaming reduces perceived latency to ~300–500 ms TTFT, and semantic caching absorbs repeat prompts at ~10 ms.',
    howToFix:
      'Enable streaming = true (SSE to clients) and add a tenant-scoped Semantic Cache ahead of the LLM path for non-personalized queries.',
  },
});

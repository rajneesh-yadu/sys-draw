/**
 * AI review rule: Production Hosted LLM API called without an LLM Gateway providing multi-provider
 * or multi-region failover (single-provider SPOF / HTTP 429 outage risk).
 */
import type { Finding, Graph } from '@/core';
import { defineRule } from '../define';
import { edgeName, incoming, nodeMap } from '../design-tools';

const ID = 'rule.ai-single-provider-spof';
const GATEWAY = 'ai.llm-gateway';

function upstreamGateways(graph: Graph, targetId: string) {
  const byId = nodeMap(graph);
  const visited = new Set<string>();
  const stack = incoming(graph, targetId).map((e) => e.source);
  const found: NonNullable<ReturnType<typeof byId.get>>[] = [];
  while (stack.length > 0) {
    const id = stack.pop()!;
    if (visited.has(id)) continue;
    visited.add(id);
    const node = byId.get(id);
    if (!node) continue;
    if (node.defId === GATEWAY) {
      found.push(node);
      continue;
    }
    for (const e of incoming(graph, id)) stack.push(e.source);
  }
  return found;
}

export default defineRule({
  id: ID,
  title: 'Single LLM provider with no gateway fallback',
  category: 'reliability',
  severity: 'warning',
  tags: ['ai', 'llm', 'reliability', 'fallback', 'spof', 'gateway'],
  appliesTo: { defIds: ['ai.llm-api'] },
  check: (ctx) => {
    const byId = nodeMap(ctx.graph);
    const out: Finding[] = [];
    for (const llm of ctx.graph.nodes) {
      if (llm.defId !== 'ai.llm-api') continue;
      const inEdges = incoming(ctx.graph, llm.id);
      if (inEdges.length === 0) continue;
      const gateways = upstreamGateways(ctx.graph, llm.id);
      if (gateways.length === 0) {
        const edge = inEdges[0]!;
        out.push({
          ruleId: ID,
          severity: 'warning',
          title: `"${llm.label}" has no LLM Gateway for fallback routing`,
          message: `${edgeName(byId, edge)}: calling one hosted LLM API directly makes a provider outage or regional HTTP 429 quota exhaustion take down the whole AI feature.`,
          targetIds: [edge.id, llm.id],
          fix: 'Route traffic through an LLM Gateway with fallbackEnabled = true to fail over across regions or secondary models.',
        });
        continue;
      }
      const noFallback = gateways.find((g) => g.config.fallbackEnabled === false);
      if (noFallback) {
        out.push({
          ruleId: ID,
          severity: 'warning',
          title: `"${noFallback.label}" has fallback routing disabled`,
          message: `"${noFallback.label}" fronts "${llm.label}" but fallbackEnabled is false, so HTTP 429 rate limits or upstream 5xx errors fail user requests instead of shifting to a backup model/region.`,
          targetIds: [noFallback.id, llm.id],
          fix: 'Set fallbackEnabled = true on the LLM Gateway.',
        });
      }
    }
    return out;
  },
  fix: (ctx, finding) => {
    const first = finding.targetIds[0];
    if (!first) return undefined;
    const gw = ctx.graph.nodes.find((n) => n.id === first && n.defId === GATEWAY);
    if (gw) {
      return {
        label: `Enable multi-provider fallback on ${gw.label}`,
        steps: [{ kind: 'setNodeConfig', nodeId: gw.id, config: { fallbackEnabled: true } }],
      };
    }
    const edge = ctx.graph.edges.find((e) => e.id === first);
    if (!edge || !ctx.components.get(GATEWAY)) return undefined;
    return {
      label: 'Insert LLM Gateway with fallback routing',
      steps: [
        {
          kind: 'insertOnEdge',
          edgeId: edge.id,
          defId: GATEWAY,
          label: 'LLM Gateway',
        },
      ],
    };
  },
  docs: {
    summary:
      'Flags Hosted LLM API nodes that are called directly without an LLM Gateway enabling multi-region or multi-provider fallback.',
    why: 'Hosted foundation model APIs regularly experience regional HTTP 429 quota saturation and latency spikes. Without gateway fallback routing, a single vendor hiccup turns into a full outage.',
    howToFix:
      'Place an LLM Gateway in front of hosted LLM APIs with fallbackEnabled = true, per-tenant TPM quotas, and a tested secondary model or region.',
  },
});

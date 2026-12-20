/**
 * AI review rule: external hosted LLM API called without an active AI Guardrails Proxy on its path
 * (PII redaction + prompt-injection defense in blocking mode).
 */
import type { Finding, Graph } from '@/core';
import { defineRule } from '../define';
import { edgeName, incoming, nodeMap } from '../design-tools';

const ID = 'rule.ai-missing-guardrails';
const GUARDRAILS = 'ai.guardrails';

/** Walk backwards from `targetId` to find any upstream `ai.guardrails` nodes. */
function upstreamGuardrails(graph: Graph, targetId: string) {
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
    if (node.defId === GUARDRAILS) {
      found.push(node);
      continue;
    }
    for (const e of incoming(graph, id)) stack.push(e.source);
  }
  return found;
}

export default defineRule({
  id: ID,
  title: 'Hosted LLM API without active AI guardrails',
  category: 'security',
  severity: 'error',
  tags: ['ai', 'security', 'guardrails', 'pii', 'prompt-injection'],
  appliesTo: { defIds: ['ai.llm-api'] },
  check: (ctx) => {
    const byId = nodeMap(ctx.graph);
    const out: Finding[] = [];
    for (const llm of ctx.graph.nodes) {
      if (llm.defId !== 'ai.llm-api') continue;
      const inEdges = incoming(ctx.graph, llm.id);
      if (inEdges.length === 0) continue;
      const guards = upstreamGuardrails(ctx.graph, llm.id);
      if (guards.length === 0) {
        const edge = inEdges[0]!;
        out.push({
          ruleId: ID,
          severity: 'error',
          title: `"${llm.label}" is called without an AI Guardrails Proxy`,
          message: `${edgeName(byId, edge)}: prompts and retrieved context go straight to an external LLM API with no PII redaction or prompt-injection screening in front.`,
          targetIds: [edge.id, llm.id],
          fix: 'Insert an AI Guardrails Proxy in front of the hosted LLM API (with PII redaction and prompt-injection filtering in block mode).',
        });
        continue;
      }
      const weak = guards.find(
        (g) =>
          g.config.piiRedaction === false ||
          g.config.promptInjectionFilter === false ||
          g.config.mode === 'audit',
      );
      if (weak) {
        out.push({
          ruleId: ID,
          severity: 'error',
          title: `"${weak.label}" is not actively blocking PII or prompt injections`,
          message: `"${weak.label}" sits in front of "${llm.label}" but has PII redaction disabled, prompt-injection filtering off, or is still in audit-only mode.`,
          targetIds: [weak.id, llm.id],
          fix: 'Enable piiRedaction, promptInjectionFilter, and mode = "block" on the AI Guardrails Proxy.',
        });
      }
    }
    return out;
  },
  fix: (ctx, finding) => {
    const first = finding.targetIds[0];
    if (!first) return undefined;
    const guardNode = ctx.graph.nodes.find((n) => n.id === first && n.defId === GUARDRAILS);
    if (guardNode) {
      return {
        label: `Enable blocking PII & injection guardrails on ${guardNode.label}`,
        steps: [
          {
            kind: 'setNodeConfig',
            nodeId: guardNode.id,
            config: { piiRedaction: true, promptInjectionFilter: true, mode: 'block' },
          },
        ],
      };
    }
    const edge = ctx.graph.edges.find((e) => e.id === first);
    if (!edge || !ctx.components.get(GUARDRAILS)) return undefined;
    return {
      label: 'Insert AI Guardrails Proxy before LLM API',
      steps: [
        {
          kind: 'insertOnEdge',
          edgeId: edge.id,
          defId: GUARDRAILS,
          label: 'AI Guardrails',
        },
      ],
    };
  },
  docs: {
    summary:
      'Flags external Hosted LLM API nodes that receive traffic without an active, blocking AI Guardrails Proxy upstream.',
    why: 'Sending raw user prompts and retrieved enterprise documents directly to a third-party LLM risks leaking PII/credentials and exposes the application to prompt-injection attacks.',
    howToFix:
      'Route all outbound LLM requests through an AI Guardrails Proxy with PII redaction, prompt-injection filtering, and mode set to "block", and restrict VPC egress so services cannot bypass it.',
  },
});

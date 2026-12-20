/**
 * AI review rule: Agent Orchestrator with an unbounded step count or zero token budget risks
 * runaway reasoning loops and huge LLM bills.
 */
import type { Finding } from '@/core';
import { defineRule } from '../define';

const ID = 'rule.ai-unbounded-agent';
const MAX_SAFE_STEPS = 20;

export default defineRule({
  id: ID,
  title: 'Unbounded agent loop or missing token budget',
  category: 'cost',
  severity: 'error',
  tags: ['ai', 'agent', 'langgraph', 'cost', 'reliability'],
  appliesTo: { defIds: ['ai.agent-orchestrator'] },
  check: (ctx) => {
    const out: Finding[] = [];
    for (const node of ctx.graph.nodes) {
      if (node.defId !== 'ai.agent-orchestrator') continue;
      const maxSteps = typeof node.config.maxSteps === 'number' ? node.config.maxSteps : 8;
      const tokenBudget = typeof node.config.tokenBudget === 'number' ? node.config.tokenBudget : 32_000;
      if (maxSteps <= MAX_SAFE_STEPS && tokenBudget > 0) continue;
      const reasons: string[] = [];
      if (maxSteps > MAX_SAFE_STEPS) reasons.push(`maxSteps = ${maxSteps} (> ${MAX_SAFE_STEPS})`);
      if (tokenBudget <= 0) reasons.push('tokenBudget = 0 (unbounded)');
      out.push({
        ruleId: ID,
        severity: 'error',
        title: `"${node.label}" has no safe loop / token cap`,
        message: `${reasons.join(' and ')}: a confused tool error or prompt loop can spin indefinitely, spiking tail latency and burning LLM spend.`,
        targetIds: [node.id],
        fix: 'Cap maxSteps (typically 6–12) and set a strict per-run tokenBudget on the Agent Orchestrator.',
      });
    }
    return out;
  },
  fix: (ctx, finding) => {
    const node = ctx.graph.nodes.find((n) => n.id === finding.targetIds[0]);
    if (!node) return undefined;
    const maxSteps = typeof node.config.maxSteps === 'number' ? node.config.maxSteps : 8;
    const tokenBudget = typeof node.config.tokenBudget === 'number' ? node.config.tokenBudget : 0;
    return {
      label: `Cap loop steps and token budget on ${node.label}`,
      steps: [
        {
          kind: 'setNodeConfig',
          nodeId: node.id,
          config: {
            maxSteps: Math.min(maxSteps, 12),
            tokenBudget: tokenBudget > 0 ? tokenBudget : 32_000,
          },
        },
      ],
    };
  },
  docs: {
    summary:
      'Flags Agent Orchestrator nodes whose maxSteps exceeds 20 or whose tokenBudget is unset (0).',
    why: 'Autonomous ReAct/LangGraph agents retry failing tools and expand context on every turn. Without hard code-enforced step and token budgets, a single edge case can loop dozens of times and drain API quotas.',
    howToFix:
      'Enforce maxSteps (≤ 12 for interactive copilots), a cumulative tokenBudget, and per-tool timeouts in the orchestrator runtime.',
  },
});

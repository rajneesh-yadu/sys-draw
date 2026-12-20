/**
 * AI HLD problem: Agentic IAM & Support Copilot with LangGraph state machine,
 * Postgres checkpointing, MCP servers (OAuth2 + least privilege), async Human-in-the-Loop
 * approval gates for high-risk mutations, PII guardrails, and LLM Gateway failover.
 */
import { defineProblem } from '../../define';
import { broken, company, design, GB, scenario, STACK } from '../kit';

const autoscale = (min: number, max: number) => ({ min, max, targetUtil: 0.65, warmupSec: 60 });

const reference = design()
  .group('use1', 'region', 'US East', { regionId: 'us-east' })
  .group('vpc', 'vpc', 'Agentic IAM VPC', { parent: 'use1' })
  .group('dmz', 'subnet', 'DMZ (public entry)', { parent: 'vpc', zone: 'dmz' })
  .group('svc', 'cluster', 'Agent Runtime & Tools Cluster', { parent: 'vpc', zone: 'private' })
  .group('data', 'subnet', 'State & Audit Data Subnet', { parent: 'vpc', zone: 'data' })

  .node('client', 'client.app', 'IAM Operators & Engineers', [0, 2], { type: 'browser' })
  .node('apigw', 'network.api-gateway', 'API Gateway (OIDC)', [1, 2], {
    type: 'managed',
    group: 'dmz',
    config: { authMode: 'oauth2', rateLimitRps: 2000, burst: 4000, timeoutMs: 20_000 },
  })
  .node('agent', 'ai.agent-orchestrator', 'LangGraph Agent Orchestrator', [2, 2], {
    type: 'medium',
    replicas: 3,
    group: 'svc',
    autoscale: autoscale(2, 8),
    config: { maxSteps: 8, tokenBudget: 32_000, checkpointing: true, pattern: 'state-graph' },
  })
  .node('ckpt', 'database.postgres', 'Checkpoint & Audit DB (Postgres)', [2, 4], {
    type: 'large',
    group: 'data',
    config: { readReplicas: 1, replication: 'sync', highAvailability: true },
  })
  .node('guard', 'ai.guardrails', 'AI Guardrails Proxy', [3, 0], {
    type: 'managed',
    group: 'svc',
    config: {
      piiRedaction: true,
      promptInjectionFilter: true,
      outputSchemaCheck: true,
      mode: 'block',
    },
  })
  .node('llmgw', 'ai.llm-gateway', 'LLM Gateway (Fallback)', [4, 0], {
    type: 'medium',
    replicas: 2,
    group: 'svc',
    config: {
      tokenRateLimitKpm: 800,
      fallbackEnabled: true,
      streaming: true,
      promptRouting: 'complexity-tiered',
    },
  })
  .node('llm', 'ai.llm-api', 'Hosted LLM API', [5, 0], {
    type: 'managed',
    replicas: 3,
    group: 'svc',
    config: {
      modelTier: 'balanced',
      avgInputTokens: 2800,
      avgOutputTokens: 500,
      rpmLimit: 5000,
      streaming: true,
    },
  })
  .node('mcp_iam', 'ai.mcp-server', 'IAM Directory MCP Server', [4, 2], {
    type: 'small',
    replicas: 2,
    group: 'svc',
    config: { toolCount: 10, authMode: 'oauth2', sandboxed: true, readOnlyDefault: true },
  })
  .node('hitl', 'ai.hitl-gate', 'HITL Approval Gate (SoD)', [3, 3], {
    type: 'managed',
    group: 'svc',
    config: { approvalTimeoutSec: 3600, riskTier: 'high-risk-writes', auditTrail: true },
  })
  .node('iam_svc', 'compute.app-server', 'Core IAM Entitlements API', [5, 2], {
    type: 'medium',
    replicas: 2,
    group: 'svc',
  })
  .node('evals', 'ai.llm-observability', 'Agent Trace & Eval Store', [5, 4], {
    type: 'small',
    replicas: 2,
    group: 'svc',
    config: { onlineEvalSampleRate: 0.2, piiMasking: true, retentionDays: 180 },
  })

  .edge('client', 'apigw', STACK.sse)
  .edge('apigw', 'agent', STACK.svc, { config: { timeoutMs: 18_000 } })
  .edge('agent', 'ckpt', STACK.postgres)
  .edge('agent', 'guard', STACK.internal, { config: { timeoutMs: 15_000 } })
  .edge('guard', 'llmgw', STACK.internal, { config: { timeoutMs: 12_000 } })
  .edge('llmgw', 'llm', STACK.sse, { config: { timeoutMs: 10_000 } })
  .edge('agent', 'mcp_iam', STACK.mcp)
  .edge('mcp_iam', 'iam_svc', STACK.svc)
  .edge('agent', 'hitl', STACK.internal, { async: true })
  .edge('hitl', 'mcp_iam', STACK.internal, { async: true })
  .edge('agent', 'evals', STACK.internal, { async: true })
  .build();

export default defineProblem({
  id: 'problem.ai-agentic-copilot',
  title: 'Agentic IAM & Support Copilot (LangGraph + MCP + HITL)',
  level: 4,
  tags: [
    'ai',
    'agent',
    'langgraph',
    'mcp',
    'hitl',
    'iam',
    'guardrails',
    company('okta'),
    company('openai'),
  ],
  requirements: {
    functional: [
      'Investigate user access issues, orphan accounts, and role entitlement questions by calling read-only tools over MCP.',
      'Propose mutating actions (revoke orphan account, grant temporary role) and pause for explicit Human-in-the-Loop approval with Separation of Duties before executing.',
      'Persist durable state checkpoints after every step so paused approvals survive restarts and resume cleanly.',
      'Stream reasoning status and final answers over SSE while recording immutable compliance traces.',
    ],
    nonFunctional: [
      'Peak ~60 agent turns/s; full diagnostic turn p99 < 5,000 ms and high-risk approval submission p99 < 400 ms.',
      'Hard loop bounds (maxSteps ≤ 12) and cumulative tokenBudget enforced in orchestrator code.',
      'Active PII/prompt-injection guardrails, multi-provider LLM Gateway fallback, and availability ≥ 99.9%.',
    ],
  },
  scale: { dau: 20_000, readWriteRatio: 4, dataSizeBytes: 200 * GB },
  scenario: scenario({
    usersByRegion: { 'north-america': 3000 },
    peakMultiplier: 2,
    payloadBytes: { req: 2_500, res: 6_000 },
    flows: [
      {
        key: 'diagnose',
        name: 'Diagnostic turn (LangGraph + Guardrails + LLM + MCP lookup)',
        share: 0.75,
        rpsPerUser: 0.01,
        op: 'read',
        path: ['client', 'apigw', 'agent', 'ckpt', 'guard', 'llmgw', 'llm', 'mcp_iam', 'iam_svc'],
      },
      {
        key: 'propose_write',
        name: 'Propose privileged action → checkpoint + HITL approval queue',
        share: 0.25,
        rpsPerUser: 0.01,
        op: 'write',
        path: ['client', 'apigw', 'agent', 'ckpt', 'hitl'],
      },
    ],
  }),
  hints: [
    'Model the agent as an explicit StateGraph with durable Postgres checkpointing so waiting hours for a manager approval holds zero threads or sockets.',
    'Cap maxSteps (e.g. 8) and set a non-zero tokenBudget on the Agent Orchestrator to stop runaway tool-error loops from draining your LLM spend.',
    'Expose backend IAM capabilities through a scoped MCP Server using per-user OAuth2 propagation (never a shared admin token) and gate writes behind a HITL Approval Gate.',
    'Because agent turns are user-specific (not suitable for a shared semantic cache), enable SSE token streaming plus AI Guardrails and LLM Gateway fallback.',
  ],
  referenceSolutions: [reference],
  rubric: [
    { slo: { metric: 'p99', op: 'lt', value: 5000, flowId: 'flow_diagnose' }, weight: 3 },
    { slo: { metric: 'p99', op: 'lt', value: 400, flowId: 'flow_propose_write' }, weight: 2 },
    { slo: { metric: 'availability', op: 'gte', value: 0.999 }, weight: 2 },
    { ruleId: 'rule.ai-unbounded-agent', weight: 3 },
    { ruleId: 'rule.ai-missing-guardrails', weight: 3 },
    { ruleId: 'rule.ai-hot-path-no-cache-or-stream', weight: 2 },
    { ruleId: 'rule.ai-single-provider-spof', weight: 2 },
    { ruleId: 'rule.db-internet-reachable', weight: 2 },
  ],
  debugVariants: [
    {
      id: 'unbounded-agent-loop',
      title: 'Confused tool errors trigger runaway $500 agent loops',
      graph: broken(reference, (g) => {
        g.node('agent').config = { ...g.node('agent').config, maxSteps: 60, tokenBudget: 0 };
      }),
      expectedFix:
        'The LangGraph Agent Orchestrator has maxSteps = 60 and tokenBudget = 0 (unbounded), letting failing tool loops burn tokens indefinitely. Cap maxSteps ≤ 12 and set a strict tokenBudget.',
      fixedWhenRulesPass: ['rule.ai-unbounded-agent'],
    },
    {
      id: 'blocking-non-streaming-llm',
      title: 'Operators stare at a blank spinner for 3+ seconds per turn',
      graph: broken(reference, (g) => {
        g.node('llm').config = { ...g.node('llm').config, streaming: false };
        g.edge('client', 'apigw').protocolStack = [...STACK.https];
        g.edge('llmgw', 'llm').protocolStack = [...STACK.https];
      }),
      expectedFix:
        'Token streaming was disabled on a high-RPS interactive agent path with no semantic cache, forcing users to wait for the full completion. Re-enable streaming = true on the LLM API (and SSE on the client/LLM edges).',
      fixedWhenRulesPass: ['rule.ai-hot-path-no-cache-or-stream'],
    },
  ],
  docs: {
    summary:
      'Design a regulated agentic IAM/support copilot with bounded LangGraph state machines, durable checkpointing, OAuth-scoped MCP tool servers, HITL approvals, and PII guardrails.',
  },
});

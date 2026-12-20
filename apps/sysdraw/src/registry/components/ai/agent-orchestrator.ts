import { z } from 'zod';
import { defineComponent } from '../../define';
import { GENERAL_PURPOSE_INSTANCES } from '../../presets';
import { scalingHelp } from '../../scaling-help';

export default defineComponent({
  id: 'ai.agent-orchestrator',
  name: 'Agent Orchestrator (LangGraph)',
  category: 'ai',
  tags: ['ai', 'agent', 'langgraph', 'orchestrator', 'react', 'state-machine', 'service'],
  icon: 'workflow',
  providerNames: {
    aws: 'Bedrock Agents / Step Functions',
    gcp: 'Vertex AI Agent Engine',
    azure: 'Azure AI Foundry Agent Service',
  },
  ports: [
    { id: 'in', direction: 'in', protocols: ['http2', 'http1', 'sse', 'grpc', 'tls13', 'tcp'] },
    { id: 'out', direction: 'out', protocols: ['http2', 'http1', 'sse', 'grpc', 'mcp', 'postgres-wire', 'tls13', 'tcp'] },
  ],
  configSchema: z
    .object({
      maxSteps: z
        .number()
        .int()
        .min(1)
        .max(100)
        .describe(
          'Hard ceiling on reasoning/tool-call loop iterations (recommended ≤ 12 to prevent runaway loops)',
        ),
      tokenBudget: z
        .number()
        .int()
        .min(0)
        .max(500_000)
        .describe('Maximum cumulative tokens allowed per agent run (0 = unbounded, dangerous in production)'),
      checkpointing: z
        .boolean()
        .describe(
          'Persist graph state after every node so long runs survive pod restarts and pause cleanly for Human-in-the-Loop approvals',
        )
        .meta({
          perfEffect: {
            true: {
              write: 1.2,
              writeAddMs: 8,
              why: 'persists serialized agent state checkpoint after each step transition',
            },
          },
        }),
      pattern: z
        .enum(['state-graph', 'react-loop', 'supervisor-multi-agent'])
        .describe('Orchestration topology: deterministic state graph vs open ReAct loop vs supervisor'),
    })
    .meta(
      scalingHelp({
        replicas: 'Stateless orchestrator workers resuming checkpointed agent threads across pods.',
        autoscale: 'Scale on active concurrent agent runs and SSE stream count.',
      }),
    ),
  defaults: {
    maxSteps: 8,
    tokenBudget: 32_000,
    checkpointing: true,
    pattern: 'state-graph',
  },
  instanceTypes: [...GENERAL_PURPOSE_INSTANCES],
  perf: {
    serviceTimeMs: { read: 25, write: 35 },
    maxConcurrencyPerInstance: 300,
    scaleCurve: 'linear',
    saturationBehavior: 'queue',
  },
  behaviors: ['configPerf'],
  docs: {
    summary:
      'Stateful execution engine (LangGraph / workflow graph) that drives multi-step LLM reasoning, tool calls, retries, checkpoint persistence, and Human-in-the-Loop interrupts.',
    howItWorks:
      'Rather than letting a prompt loop infinitely, a LangGraph-style orchestrator models the agent as an explicit state machine of nodes (retrieve, plan, call tool, reflect, approve, respond) with bounded edges. After each node, the state is checkpointed to Postgres/Redis so the run can pause for hours awaiting a human approval and resume on any pod.',
    tradeoffs: [
      'Deterministic state graphs are far easier to test, bound, and audit than open-ended multi-agent chatter, at the cost of designing explicit transitions.',
      'Each extra reasoning loop multiplies end-to-end latency and token spend — use deterministic workflows wherever a fixed DAG suffices, and reserve dynamic loops for ambiguous tasks.',
    ],
    interviewTips: [
      'Always state three production controls on every agent: (1) maxSteps cap, (2) token/cost budget, and (3) durable checkpointing + idempotency keys on mutating tools.',
      'Distinguish workflows (fixed code paths calling LLMs) from agents (LLM decides the next tool/branch).',
    ],
  },
  security: {
    defaultPorts: [443, 8080],
    threats: [
      'Runaway agent loops burning thousands of dollars in LLM tokens',
      'Prompt-injected tool outputs tricking the agent into calling mutating tools (confused deputy)',
    ],
    controls: [
      'Enforce strict maxSteps, wall-clock timeout, and per-run token budgets in code',
      'Require a Human-in-the-Loop (HITL) approval gate before any high-risk write/delete tool executes',
    ],
  },
});

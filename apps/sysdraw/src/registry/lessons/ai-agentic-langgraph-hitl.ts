/** AI Learn-mode lesson: LangGraph state machines, loop bounds, checkpointing, and HITL gates. */
import { defineLesson } from '../define';
import { design, STACK } from '../problems/kit';

const board = design()
  .group('use1', 'region', 'US East', { regionId: 'us-east' })
  .node('client', 'client.app', 'Operators', [0, 1], { type: 'browser' })
  .node('agent', 'ai.agent-orchestrator', 'Agent Orchestrator (LangGraph)', [1, 1], {
    type: 'medium',
    replicas: 2,
    group: 'use1',
    config: { maxSteps: 8, tokenBudget: 32_000, checkpointing: true, pattern: 'state-graph' },
  })
  .node('ckpt', 'database.postgres', 'Checkpoint Store (Postgres)', [1, 2], {
    type: 'medium',
    group: 'use1',
  })
  .node('guard', 'ai.guardrails', 'AI Guardrails', [2, 0], {
    type: 'managed',
    group: 'use1',
  })
  .node('gw', 'ai.llm-gateway', 'LLM Gateway', [3, 0], {
    type: 'small',
    replicas: 2,
    group: 'use1',
  })
  .node('llm', 'ai.llm-api', 'Hosted LLM API', [4, 0], {
    type: 'managed',
    replicas: 2,
    group: 'use1',
  })
  .node('hitl', 'ai.hitl-gate', 'HITL Approval Gate', [2, 2], {
    type: 'managed',
    group: 'use1',
  })
  .node('mcp', 'ai.mcp-server', 'IAM MCP Server', [3, 2], {
    type: 'small',
    replicas: 2,
    group: 'use1',
  })
  .edge('client', 'agent', STACK.sse)
  .edge('agent', 'ckpt', STACK.postgres)
  .edge('agent', 'guard', STACK.internal)
  .edge('guard', 'gw', STACK.internal)
  .edge('gw', 'llm', STACK.sse)
  .edge('agent', 'hitl', STACK.internal, { async: true })
  .edge('hitl', 'mcp', STACK.internal, { async: true })
  .edge('agent', 'mcp', STACK.mcp)
  .build();

export default defineLesson({
  id: 'lesson.ai-agentic-langgraph-hitl',
  title: 'Agentic workflows: LangGraph state, bounds & HITL gates',
  level: 3,
  tags: ['ai', 'agent', 'langgraph', 'hitl', 'checkpointing'],
  related: ['ai.agent-orchestrator', 'ai.hitl-gate', 'rule.ai-unbounded-agent'],
  steps: [
    {
      title: 'Workflows vs. open-ended agents',
      body: 'Use deterministic code workflows whenever the steps are predictable. Reserve an Agent Orchestrator (StateGraph / ReAct loop) for tasks where the next tool call depends on intermediate findings — and encode explicit state transitions rather than an unconstrained while(true) loop.',
      focusIds: ['node_agent'],
    },
    {
      title: 'Bound every run with maxSteps and tokenBudget',
      body: 'If a tool returns an ambiguous error, an unbounded agent retries in circles and burns dollars per request. Always enforce hard maxSteps (6–12) and cumulative tokenBudget caps in code — never rely on prompt instructions to stop looping.',
      focusIds: ['node_agent', 'node_llm'],
    },
    {
      title: 'Checkpointing unlocks async Human-in-the-Loop (HITL)',
      body: 'Persisting graph state to Postgres after every node means high-risk actions (revoking access, issuing refunds) can pause cleanly at the HITL Approval Gate, release all threads, and resume hours later on any worker pod once an authorized reviewer approves.',
      focusIds: ['node_ckpt', 'node_hitl', 'node_mcp'],
    },
  ],
  quiz: [
    {
      question: 'Why must an Agent Orchestrator checkpoint state before pausing at a HITL Approval Gate?',
      options: [
        'To make the LLM temperature deterministic',
        'So the paused run holds zero open threads/sockets and can resume hours later on any pod after human approval',
        'Because Postgres cannot store JSON without checkpointing',
        'To skip OAuth validation on the MCP server',
      ],
      answerIndex: 1,
      explanation:
        'Humans take minutes or hours to approve; durable checkpoints free worker memory and survive deploys/restarts.',
    },
    {
      question: 'What is the safest way to stop an agent from getting stuck in a runaway tool-call loop?',
      options: [
        'Add "please do not loop" to the system prompt',
        'Enforce hard maxSteps and tokenBudget ceilings inside the orchestrator code',
        'Remove all tool error messages',
        'Disable checkpointing',
      ],
      answerIndex: 1,
      explanation:
        'Prompt suggestions are probabilistic; loop limits and token budgets must be deterministic code guardrails.',
    },
    {
      question: 'Which security check prevents a requester from approving their own sensitive agent action?',
      options: [
        'CORS headers',
        'Separation of Duties (approver != requester) plus binding the approval token to the exact hashed tool arguments',
        'Semantic caching',
        'Enabling HTTP/3',
      ],
      answerIndex: 1,
      explanation:
        'SoD and cryptographic argument binding ensure an independent reviewer approved the exact parameters being executed.',
    },
  ],
  board,
  docs: {
    summary:
      'Building bounded, auditable agentic systems with LangGraph-style state machines, durable checkpointing, loop/token caps, and async Human-in-the-Loop approvals.',
  },
});

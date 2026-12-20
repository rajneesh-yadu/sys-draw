/** AI Learn-mode lesson: Model Context Protocol (MCP) hosts, servers, transport, and tool security. */
import { defineLesson } from '../define';
import { design, STACK } from '../problems/kit';

const board = design()
  .group('use1', 'region', 'US East', { regionId: 'us-east' })
  .node('client', 'client.app', 'AI Host / IDE / Web UI', [0, 1], { type: 'browser' })
  .node('agent', 'ai.agent-orchestrator', 'Agent Host (MCP Client)', [1, 1], {
    type: 'medium',
    replicas: 2,
    group: 'use1',
  })
  .node('mcp1', 'ai.mcp-server', 'Ticketing MCP Server', [2, 0], {
    type: 'small',
    replicas: 2,
    group: 'use1',
    config: { toolCount: 8, authMode: 'oauth2', sandboxed: true, readOnlyDefault: true },
  })
  .node('mcp2', 'ai.mcp-server', 'IAM Directory MCP Server', [2, 2], {
    type: 'small',
    replicas: 2,
    group: 'use1',
    config: { toolCount: 10, authMode: 'oauth2', sandboxed: true, readOnlyDefault: true },
  })
  .node('svc', 'compute.app-server', 'Core Enterprise API', [3, 1], {
    type: 'medium',
    replicas: 2,
    group: 'use1',
  })
  .edge('client', 'agent', STACK.sse)
  .edge('agent', 'mcp1', STACK.mcp)
  .edge('agent', 'mcp2', STACK.mcp)
  .edge('mcp1', 'svc', STACK.svc)
  .edge('mcp2', 'svc', STACK.svc)
  .build();

export default defineLesson({
  id: 'lesson.ai-mcp-architecture',
  title: 'MCP architecture: clients, servers & tool security',
  level: 2,
  tags: ['ai', 'mcp', 'protocol', 'tools', 'security'],
  related: ['mcp', 'ai.mcp-server', 'ai.agent-orchestrator'],
  steps: [
    {
      title: 'Solving the N × M tool integration problem',
      body: 'Before MCP, connecting N AI apps to M enterprise systems meant maintaining N × M custom adapters. With Model Context Protocol, each backend domain ships one MCP Server exposing typed tools, resources, and prompts over JSON-RPC 2.0 — and any MCP-compatible host or agent can use it.',
      focusIds: ['node_agent', 'node_mcp1', 'node_mcp2'],
    },
    {
      title: 'Streamable HTTP/TLS transport and capability handshake',
      body: 'Remote production MCP servers run over Streamable HTTP + TLS (with optional SSE for progress streaming), starting with an initialize capability handshake followed by tools/list and tools/call. Click the MCP edges to inspect the protocol stack and JSON-RPC handshake.',
      focusIds: ['edge_agent-mcp1', 'edge_agent-mcp2'],
    },
    {
      title: 'Avoid tool bloat and confused-deputy attacks',
      body: 'Keep each MCP server focused (~5–15 coarse-grained intent tools) so tool schemas do not bloat the LLM prompt. Always propagate the end user’s OAuth 2.1 identity into the MCP server instead of running tools under a shared god-mode service token.',
      focusIds: ['node_mcp2', 'node_svc'],
    },
  ],
  quiz: [
    {
      question: 'What wire format and core methods does MCP use between an agent client and an MCP server?',
      options: [
        'Binary Thrift with get/set',
        'JSON-RPC 2.0 with initialize, tools/list, tools/call, and resources/read',
        'Raw SQL over TCP port 5432',
        'SMTP mail envelopes',
      ],
      answerIndex: 1,
      explanation:
        'MCP standardizes capability negotiation and tool invocation on JSON-RPC 2.0 over stdio (local) or Streamable HTTP/SSE (remote).',
    },
    {
      question: 'Why is exposing 120 raw CRUD endpoints on a single MCP server an anti-pattern?',
      options: [
        'JSON-RPC only supports 10 methods',
        'All those tool schemas consume huge prompt token budgets and degrade LLM tool-selection accuracy',
        'HTTP/2 blocks more than 20 endpoints',
        'MCP servers cannot call REST APIs',
      ],
      answerIndex: 1,
      explanation:
        'Coarse-grained, intent-shaped tools keep prompt overhead small and help the model pick the right action reliably.',
    },
    {
      question: 'How do you prevent a confused-deputy privilege escalation through an MCP server?',
      options: [
        'Give the MCP server an admin database password and trust the prompt',
        'Propagate the authenticated user’s least-privilege OAuth token and validate arguments server-side',
        'Disable TLS inside the VPC',
        'Cache tool outputs globally across all users',
      ],
      answerIndex: 1,
      explanation:
        'Treat LLM-generated tool arguments as untrusted input and enforce the calling user’s real RBAC permissions inside the MCP server.',
    },
  ],
  board,
  docs: {
    summary:
      'How Model Context Protocol (MCP) decouples AI agents from enterprise backends, how Streamable HTTP/JSON-RPC works, and how to secure production MCP servers.',
  },
});

import { defineProtocol } from '../define';

export default defineProtocol({
  id: 'mcp',
  name: 'Model Context Protocol (MCP)',
  osiLayer: 7,
  handshakeRtts: 1,
  perMessageOverheadBytes: 96, // JSON-RPC 2.0 envelope (jsonrpc, id, method, params)
  multiplexing: true,
  reliable: true,
  ordered: true,
  encrypted: false,
  runsOn: ['http2', 'http1', 'sse'],
  pattern: 'request-response',
  ports: { plain: [3000], secure: [443] },
  handshakeSequence: [
    {
      from: 'client',
      message: 'initialize',
      detail: 'JSON-RPC 2.0 capability negotiation (protocolVersion, clientInfo)',
    },
    {
      from: 'server',
      message: 'initialize result',
      detail: 'Server capabilities (tools, resources, prompts)',
    },
    {
      from: 'client',
      message: 'notifications/initialized',
      detail: 'Session ready for tools/list and tools/call requests',
    },
  ],
  suggestedStacks: [
    {
      from: ['ai.agent-orchestrator'],
      to: ['ai.mcp-server'],
      stack: ['tcp', 'tls13', 'http2', 'mcp'],
      why: 'Agents discover and call external tools via MCP (JSON-RPC 2.0 over Streamable HTTP/TLS)',
    },
  ],
  docs: {
    summary:
      'Open JSON-RPC 2.0 protocol connecting AI hosts and agent orchestrators to external tools, data resources, and prompt templates through standardized MCP servers.',
    handshakeSteps: [
      'Client sends JSON-RPC initialize with supported protocol version and client capabilities',
      'Server replies with its capabilities (tools, resources, prompts) and session ID',
      'Client confirms with notifications/initialized, then invokes tools/list and tools/call (with optional SSE progress streaming)',
    ],
    headerFields: [
      'JSON-RPC 2.0 body: jsonrpc, id, method (tools/list, tools/call, resources/read), params',
      'HTTP headers: Content-Type: application/json, Accept: application/json, text/event-stream',
      'Mcp-Session-Id for Streamable HTTP session affinity and Authorization (OAuth 2.1 bearer token)',
    ],
    securityNotes: [
      'Always authenticate remote MCP servers with OAuth 2.1 or mTLS — never expose unauthenticated tool endpoints.',
      'Validate every tool argument server-side and enforce least-privilege RBAC per user; treat LLM-generated arguments as untrusted input.',
      'Guard against tool poisoning (malicious instructions hidden inside dynamic tool descriptions or tool outputs).',
    ],
  },
});

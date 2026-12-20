import { z } from 'zod';
import { defineComponent } from '../../define';
import { GENERAL_PURPOSE_INSTANCES } from '../../presets';
import { scalingHelp } from '../../scaling-help';

export default defineComponent({
  id: 'ai.mcp-server',
  name: 'MCP Server / Tool Registry',
  category: 'ai',
  tags: ['ai', 'mcp', 'tools', 'agent', 'protocol', 'service'],
  icon: 'plug',
  providerNames: {
    aws: 'Lambda / ECS MCP Server',
    gcp: 'Cloud Run MCP Server',
    azure: 'Azure Container Apps MCP',
  },
  ports: [
    { id: 'in', direction: 'in', protocols: ['mcp', 'http2', 'http1', 'sse', 'tls13', 'tcp'] },
    { id: 'backends', direction: 'out', protocols: ['http2', 'http1', 'grpc', 'postgres-wire', 'tls13', 'tcp'] },
  ],
  configSchema: z
    .object({
      toolCount: z
        .number()
        .int()
        .min(1)
        .max(200)
        .describe('Number of exposed tools (too many tools bloat LLM context and hurt tool-selection accuracy)'),
      authMode: z
        .enum(['oauth2', 'mtls', 'none'])
        .describe('Authentication enforcing caller identity and user-scoped permissions on tool calls'),
      sandboxed: z
        .boolean()
        .describe('Run untrusted code/query tools inside isolated sandboxes with strict egress & timeout limits')
        .meta({
          perfEffect: {
            true: {
              read: 1.15,
              write: 1.15,
              readAddMs: 12,
              writeAddMs: 12,
              why: 'sandbox boundary and argument schema validation add small per-call overhead',
            },
          },
        }),
      readOnlyDefault: z
        .boolean()
        .describe('Restrict default toolset to read-only operations; gate mutations separately'),
    })
    .meta(
      scalingHelp({
        replicas: 'Stateless MCP server replicas behind Streamable HTTP/TLS handling tools/list and tools/call.',
      }),
    ),
  defaults: {
    toolCount: 12,
    authMode: 'oauth2',
    sandboxed: true,
    readOnlyDefault: true,
  },
  instanceTypes: [...GENERAL_PURPOSE_INSTANCES],
  perf: {
    serviceTimeMs: { read: 18, write: 30 },
    maxConcurrencyPerInstance: 300,
    scaleCurve: 'linear',
    saturationBehavior: 'queue',
  },
  behaviors: ['configPerf'],
  docs: {
    summary:
      'Standardized Model Context Protocol (MCP) server exposing curated domain tools, read-only resources, and strict schema validation to AI agents over JSON-RPC 2.0.',
    howItWorks:
      'Instead of writing bespoke N×M tool glue for every agent framework and backend API, each domain exposes a thin MCP server. The agent orchestrator connects over Streamable HTTP (or stdio locally), discovers tool schemas via `tools/list`, invokes actions via `tools/call`, and receives structured outputs while the MCP server enforces user OAuth scopes, rate limits, and audit logging.',
    tradeoffs: [
      'Clean decoupling between agent runtimes and enterprise systems, but exposing 100+ raw CRUD endpoints as MCP tools degrades LLM tool selection and wastes prompt tokens.',
      'Tool outputs flow straight back into the LLM context — oversized JSON payloads quickly blow up context windows unless summarized/paginated.',
    ],
    interviewTips: [
      'Design coarse-grained, intent-oriented MCP tools (e.g. `get_user_access_summary`) rather than 1-to-1 wrappers around low-level REST tables.',
      'Propagate the end user’s OAuth/RBAC identity into the MCP server — never give an MCP server a god-mode service account.',
    ],
  },
  security: {
    defaultPorts: [443, 3000],
    threats: [
      'Confused-deputy privilege escalation if MCP server uses a shared admin token',
      'Tool poisoning or SSRF via unvalidated LLM-generated parameters',
    ],
    controls: [
      'OAuth 2.1 / mTLS with per-user least-privilege token propagation',
      'Strict JSON Schema validation, allowlisted target URLs, and immutable tool audit logs',
    ],
  },
});

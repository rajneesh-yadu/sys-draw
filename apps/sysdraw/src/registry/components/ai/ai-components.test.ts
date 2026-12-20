import { describe, expect, it } from 'vitest';
import { componentDisplayName, registry, suggestedStacks } from '../../index';

const EXPECTED_AI_COMPONENTS = [
  'ai.agent-orchestrator',
  'ai.embedding-service',
  'ai.gpu-inference',
  'ai.guardrails',
  'ai.hitl-gate',
  'ai.hybrid-search',
  'ai.ingestion-pipeline',
  'ai.llm-api',
  'ai.llm-gateway',
  'ai.llm-observability',
  'ai.mcp-server',
  'ai.reranker',
  'ai.semantic-cache',
  'ai.vector-db',
] as const;

describe('AI Engineering registry entries (Phase 3)', () => {
  it('auto-discovers all 14 AI components under the ai category', () => {
    const ai = registry.list({ kind: 'component', category: 'ai' });
    expect(ai.map((c) => c.id).sort()).toEqual([...EXPECTED_AI_COMPONENTS].sort());
  });

  it('provides AWS, GCP, and Azure product names for every AI component', () => {
    for (const id of EXPECTED_AI_COMPONENTS) {
      const def = registry.require(id, 'component');
      expect(componentDisplayName(def, 'aws')).not.toBe(def.name);
      expect(componentDisplayName(def, 'gcp')).not.toBe(def.name);
      expect(componentDisplayName(def, 'azure')).not.toBe(def.name);
    }
  });

  it('registers the MCP protocol and suggests it from agent orchestrator to MCP server', () => {
    const mcp = registry.require('mcp', 'protocol');
    expect(mcp.osiLayer).toBe(7);
    expect(mcp.runsOn).toContain('http2');

    const agent = registry.require('ai.agent-orchestrator', 'component');
    const server = registry.require('ai.mcp-server', 'component');
    expect(suggestedStacks(registry, agent, server)[0]).toMatchObject({
      protocolId: 'mcp',
      stack: ['tcp', 'tls13', 'http2', 'mcp'],
    });
  });
});

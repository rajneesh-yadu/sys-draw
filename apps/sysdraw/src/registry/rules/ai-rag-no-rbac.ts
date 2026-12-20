/**
 * AI review rule: Vector Database or Hybrid Search Index missing pre-filtered document-level RBAC.
 */
import type { Finding } from '@/core';
import { defineRule } from '../define';

const ID = 'rule.ai-rag-no-rbac';

export default defineRule({
  id: ID,
  title: 'RAG retrieval store without document-level RBAC',
  category: 'security',
  severity: 'error',
  tags: ['ai', 'rag', 'rbac', 'security', 'vector-db'],
  appliesTo: { defIds: ['ai.vector-db', 'ai.hybrid-search'] },
  check: (ctx) => {
    const out: Finding[] = [];
    for (const node of ctx.graph.nodes) {
      if (node.defId !== 'ai.vector-db' && node.defId !== 'ai.hybrid-search') continue;
      if (node.config.documentRbac !== false) continue;
      out.push({
        ruleId: ID,
        severity: 'error',
        title: `"${node.label}" has document-level RBAC disabled`,
        message:
          'Without pre-filtered tenant/ACL predicates on vector and keyword queries, RAG retrieval can pull restricted documents from other users or departments straight into the LLM prompt.',
        targetIds: [node.id],
        fix: 'Enable documentRbac on the retrieval index and pass verified user/tenant ACL filters on every query.',
      });
    }
    return out;
  },
  fix: (ctx, finding) => {
    const node = ctx.graph.nodes.find((n) => n.id === finding.targetIds[0]);
    if (!node) return undefined;
    return {
      label: `Enable document-level RBAC on ${node.label}`,
      steps: [{ kind: 'setNodeConfig', nodeId: node.id, config: { documentRbac: true } }],
    };
  },
  docs: {
    summary:
      'Flags Vector Database and Hybrid Search Index nodes that have documentRbac turned off.',
    why: 'In enterprise RAG, relying on system prompts to hide unauthorized chunks fails immediately under prompt injection. Access control must be enforced at retrieval time via pre-filtered metadata ACLs.',
    howToFix:
      'Set documentRbac = true and attach tenant_id / role_ids metadata during ingestion, filtering inside the database query before top-K results are returned.',
  },
});

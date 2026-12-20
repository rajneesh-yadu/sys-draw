/**
 * AI review rule: Pure vector-only RAG feeding an LLM without Hybrid Search or a Reranker misses
 * exact identifiers (IDs, policy numbers, acronyms) and packs noisier chunks into the prompt.
 */
import type { Finding } from '@/core';
import { defineRule } from '../define';

const ID = 'rule.ai-rag-no-rerank-or-hybrid';
const RERANKER = 'ai.reranker';

export default defineRule({
  id: ID,
  title: 'Vector-only RAG without hybrid search or reranker',
  category: 'performance',
  severity: 'info',
  tags: ['ai', 'rag', 'hybrid-search', 'reranker', 'retrieval'],
  appliesTo: { defIds: ['ai.vector-db'] },
  check: (ctx) => {
    const hasLlm = ctx.graph.nodes.some(
      (n) => n.defId === 'ai.llm-api' || n.defId === 'ai.gpu-inference',
    );
    if (!hasLlm) return [];
    const hasHybridOrRerank = ctx.graph.nodes.some(
      (n) => n.defId === 'ai.hybrid-search' || n.defId === RERANKER,
    );
    if (hasHybridOrRerank) return [];

    const vectorNodes = ctx.graph.nodes.filter((n) => n.defId === 'ai.vector-db');
    return vectorNodes.map(
      (node): Finding => ({
        ruleId: ID,
        severity: 'info',
        title: `"${node.label}" uses dense vectors alone without hybrid search or reranking`,
        message:
          'Dense embeddings capture paraphrased meaning well but frequently miss exact policy codes, SKUs, or error strings, and send noisier chunks to the LLM.',
        targetIds: [node.id],
        fix: 'Pair vector retrieval with a Cross-Encoder Reranker (top-40 → top-6) or upgrade to a Hybrid Search Index (BM25 + vector RRF).',
      }),
    );
  },
  fix: (ctx, finding) => {
    const vdb = ctx.graph.nodes.find((n) => n.id === finding.targetIds[0]);
    if (!vdb || !ctx.components.get(RERANKER)) return undefined;
    return {
      label: `Add a Cross-Encoder Reranker after ${vdb.label}`,
      steps: [
        {
          kind: 'addNode',
          defId: RERANKER,
          label: 'Reranker',
          near: vdb.id,
          connectFrom: [vdb.id],
        },
      ],
    };
  },
  docs: {
    summary:
      'Advises adding Hybrid Search (BM25 + vector) or a Cross-Encoder Reranker when a RAG design relies on a plain Vector Database alone.',
    why: 'Enterprise queries mix natural language with exact codes/names. Adding BM25 hybrid retrieval and cross-encoder reranking raises top-5 precision while cutting downstream LLM input tokens.',
    howToFix:
      'Switch to Hybrid Search (BM25 + dense vector fused via RRF) and/or add a Cross-Encoder Reranker between retrieval and prompt assembly.',
  },
});

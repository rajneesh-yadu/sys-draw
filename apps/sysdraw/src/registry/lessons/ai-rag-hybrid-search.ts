/** AI Learn-mode lesson: RAG, hybrid BM25 + vector search, cross-encoder reranking, and RBAC. */
import { defineLesson } from '../define';
import { design, STACK } from '../problems/kit';

const board = design()
  .group('use1', 'region', 'US East', { regionId: 'us-east' })
  .node('client', 'client.app', 'Employees', [0, 1], { type: 'browser' })
  .node('api', 'compute.app-server', 'RAG Orchestrator API', [1, 1], {
    type: 'medium',
    replicas: 3,
    group: 'use1',
  })
  .node('embed', 'ai.embedding-service', 'Embedding Service', [2, 0], {
    type: 'small',
    replicas: 2,
    group: 'use1',
  })
  .node('hybrid', 'ai.hybrid-search', 'Hybrid Index (BM25 + Vector)', [2, 1], {
    type: 'mem-large',
    group: 'use1',
    config: { bm25Weight: 0.4, rrfEnabled: true, documentRbac: true, shards: 2 },
  })
  .node('rerank', 'ai.reranker', 'Cross-Encoder Reranker', [2, 2], {
    type: 'small',
    replicas: 2,
    group: 'use1',
  })
  .node('guard', 'ai.guardrails', 'AI Guardrails', [3, 1], {
    type: 'managed',
    group: 'use1',
  })
  .node('llm', 'ai.llm-api', 'Hosted LLM API', [4, 1], {
    type: 'managed',
    replicas: 2,
    group: 'use1',
  })
  .edge('client', 'api', STACK.sse)
  .edge('api', 'embed', STACK.internal)
  .edge('api', 'hybrid', STACK.internal)
  .edge('api', 'rerank', STACK.internal)
  .edge('api', 'guard', STACK.internal)
  .edge('guard', 'llm', STACK.sse)
  .build();

export default defineLesson({
  id: 'lesson.ai-rag-hybrid-search',
  title: 'RAG: hybrid search, reranking & document RBAC',
  level: 2,
  tags: ['ai', 'rag', 'hybrid-search', 'reranker', 'rbac', 'vector-db'],
  related: ['ai.embedding-service', 'ai.hybrid-search', 'ai.reranker', 'rule.ai-rag-no-rbac'],
  steps: [
    {
      title: 'Why pure vector search misses enterprise queries',
      body: 'Dense embeddings excel at paraphrased intent ("cancel my card" ≈ "freeze payment instrument"), but struggle on exact policy IDs, error codes, or acronyms. Hybrid Search runs a lexical BM25 leg and an HNSW vector leg in parallel, merging both rankings with Reciprocal Rank Fusion (RRF).',
      focusIds: ['node_embed', 'node_hybrid'],
    },
    {
      title: 'Enforce document RBAC before retrieval — never in the prompt',
      body: 'In multi-tenant or BFSI environments, filter chunks by tenant_id and user role ACLs inside the search index before returning top-K candidates. If an unauthorized passage ever enters the LLM prompt, prompt injection can extract it.',
      focusIds: ['node_hybrid'],
    },
    {
      title: 'Two-stage funnel: recall top-40, rerank to top-6',
      body: 'A Cross-Encoder Reranker scores each (query, passage) pair jointly to push the best 5–6 chunks to the top. Paying ~50 ms in the reranker typically saves 500+ ms and 60% input token cost on the downstream LLM while cutting hallucinations.',
      focusIds: ['node_rerank', 'node_llm'],
    },
    {
      title: 'Try it on the mini-board',
      body: 'Load this board, toggle documentRbac off on the Hybrid Index to watch rule.ai-rag-no-rbac fire, and compare latency when switching the Reranker between fast and accurate modes.',
      focusIds: ['node_guard', 'edge_guard-llm'],
    },
  ],
  quiz: [
    {
      question: 'Why do production RAG systems use Reciprocal Rank Fusion (RRF) for hybrid search?',
      options: [
        'It compresses 1536-dim vectors to 64 dimensions',
        'It merges unbounded BM25 keyword scores and cosine similarities using ranks instead of brittle score scaling',
        'It replaces the need for an embedding model',
        'It caches LLM responses in Redis',
      ],
      answerIndex: 1,
      explanation:
        'BM25 scores and vector cosine scores live on totally different scales; RRF combines their rank positions cleanly.',
    },
    {
      question: 'Where must document-level RBAC be enforced in an enterprise RAG pipeline?',
      options: [
        'Inside the LLM system prompt ("do not reveal restricted docs")',
        'In the frontend browser after the LLM responds',
        'As pre-filtered metadata predicates inside the retrieval store before top-K results return',
        'Only during weekly offline evaluations',
      ],
      answerIndex: 2,
      explanation:
        'Pre-filtering at retrieval time ensures unauthorized chunks never enter the LLM prompt context.',
    },
    {
      question: 'How can adding a 50 ms Cross-Encoder Reranker make an enterprise RAG system cheaper and faster overall?',
      options: [
        'It bypasses TLS encryption',
        'It narrows 40 noisy candidate chunks down to 5–6 crisp passages, shrinking LLM prompt tokens and prefill time',
        'It deletes documents from S3 automatically',
        'It eliminates the need for vector embeddings',
      ],
      answerIndex: 1,
      explanation:
        'Passing 6 high-precision chunks instead of 25 noisy ones dramatically cuts input token spend and prefill latency.',
    },
  ],
  board,
  docs: {
    summary:
      'Two-stage enterprise RAG retrieval: combining BM25 lexical search with dense vector search via RRF, pre-filtered document RBAC, and cross-encoder reranking.',
  },
});

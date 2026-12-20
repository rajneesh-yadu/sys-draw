import { z } from 'zod';
import { defineComponent } from '../../define';
import { MEMORY_OPTIMISED_INSTANCES } from '../../presets';
import { scalingHelp } from '../../scaling-help';

export default defineComponent({
  id: 'ai.hybrid-search',
  name: 'Hybrid Search Index',
  category: 'ai',
  tags: ['ai', 'rag', 'hybrid-search', 'bm25', 'vector-db', 'rrf', 'search', 'database'],
  icon: 'search',
  providerNames: {
    aws: 'OpenSearch Hybrid Search',
    gcp: 'Vertex AI Search',
    azure: 'Azure AI Search',
  },
  ports: [
    { id: 'in', direction: 'in', protocols: ['http2', 'http1', 'grpc', 'tls13', 'tcp'] },
  ],
  configSchema: z
    .object({
      bm25Weight: z
        .number()
        .min(0)
        .max(1)
        .describe('Balance between lexical BM25 exact matching and dense semantic vector recall (0.3–0.5 typical)'),
      rrfEnabled: z
        .boolean()
        .describe(
          'Combine lexical and vector rankings with Reciprocal Rank Fusion (RRF) so incompatible score scales merge cleanly',
        ),
      documentRbac: z
        .boolean()
        .describe('Apply tenant and role ACL filters inside both BM25 and ANN retrieval legs'),
      shards: z
        .number()
        .int()
        .min(1)
        .max(100)
        .describe('Index shards for parallel query fan-out and corpus scaling')
        .meta({ scaling: 'shards' }),
    })
    .meta(
      scalingHelp({
        replicas: 'Replica copies per shard for high availability and concurrent search QPS.',
        instanceType: 'Memory-optimised nodes keep both inverted BM25 postings and HNSW graphs hot.',
      }),
    ),
  defaults: { bm25Weight: 0.4, rrfEnabled: true, documentRbac: true, shards: 2 },
  instanceTypes: [...MEMORY_OPTIMISED_INSTANCES],
  perf: {
    serviceTimeMs: { read: 18, write: 28 },
    maxConcurrencyPerInstance: 200,
    scaleCurve: 'sublinear',
    saturationBehavior: 'queue',
  },
  behaviors: ['configPerf'],
  docs: {
    summary:
      'Combines keyword/BM25 lexical search with dense vector search via Reciprocal Rank Fusion (RRF) so RAG finds both exact codes/names and conceptual paraphrases.',
    howItWorks:
      'Each query runs two parallel legs over the same RBAC-filtered corpus: an inverted index (BM25) catches exact policy numbers, SKU codes, and error strings, while an HNSW vector index captures paraphrased intent. Reciprocal Rank Fusion merges both ranked lists (`score = Σ 1/(k + rank)`) without brittle score-normalization hacks.',
    tradeoffs: [
      'Consistently outperforms pure vector search on enterprise/technical docs, at the cost of maintaining both inverted and vector indexes (~1.4× storage and write CPU).',
      'Requires tuning RRF / BM25 weights against an offline retrieval eval set (Recall@K, MRR, NDCG).',
    ],
    interviewTips: [
      'When asked "how do you improve RAG retrieval quality?", lead with Hybrid Search (BM25 + Dense Vector + RRF) + Cross-Encoder Reranker + Metadata/RBAC filtering.',
      'Explain why Reciprocal Rank Fusion (RRF) beats raw score averaging: BM25 scores are unbounded while cosine similarity is in [-1, 1], so rank-based fusion stays stable.',
    ],
  },
  security: {
    defaultPorts: [443, 9200],
    threats: ['ACL drift between source document store and search index', 'Unfiltered cross-tenant queries'],
    controls: [
      'Enforce mandatory security filters on both lexical and vector query legs',
      'Private VPC access with TLS and fine-grained index roles',
    ],
  },
});

import { z } from 'zod';
import { defineComponent } from '../../define';
import { MEMORY_OPTIMISED_INSTANCES } from '../../presets';
import { scalingHelp } from '../../scaling-help';

export default defineComponent({
  id: 'ai.vector-db',
  name: 'Vector Database',
  category: 'ai',
  tags: ['ai', 'rag', 'vector-db', 'pgvector', 'pinecone', 'qdrant', 'hnsw', 'database'],
  icon: 'database',
  providerNames: {
    aws: 'Aurora pgvector / OpenSearch Vector',
    gcp: 'AlloyDB pgvector / Vertex Vector',
    azure: 'Azure Cosmos / Postgres pgvector',
  },
  ports: [
    { id: 'in', direction: 'in', protocols: ['http2', 'http1', 'grpc', 'postgres-wire', 'tls13', 'tcp'] },
  ],
  configSchema: z
    .object({
      indexType: z
        .enum(['hnsw', 'ivfflat'])
        .describe(
          'ANN index: HNSW gives high recall and fast queries (more RAM); IVFFlat uses less RAM with slower build/tune trade-offs',
        )
        .meta({
          perfEffect: {
            ivfflat: {
              read: 1.5,
              write: 0.7,
              why: 'IVFFlat probes inverted lists (cheaper inserts, slower high-recall search than HNSW)',
            },
          },
        }),
      dimensions: z
        .enum(['384', '768', '1536', '3072'])
        .describe('Embedding vector width stored per chunk'),
      documentRbac: z
        .boolean()
        .describe(
          'Enforce pre-filtered tenant/ACL metadata predicates on every vector query so users only retrieve documents they are permitted to read',
        ),
      readReplicas: z
        .number()
        .int()
        .min(0)
        .max(10)
        .describe('Read replicas scaling concurrent ANN queries')
        .meta({ scaling: 'readReplicas' }),
    })
    .meta(
      scalingHelp({
        replicas: 'Primary vector index node(s); add Read replicas to scale high-QPS semantic search.',
        instanceType:
          'Memory-optimised instances matter: HNSW graphs perform best when the index fits in RAM.',
      }),
    ),
  defaults: {
    indexType: 'hnsw',
    dimensions: '1536',
    documentRbac: true,
    readReplicas: 1,
  },
  instanceTypes: [...MEMORY_OPTIMISED_INSTANCES],
  perf: {
    serviceTimeMs: { read: 12, write: 20 },
    maxConcurrencyPerInstance: 250,
    scaleCurve: 'sublinear',
    saturationBehavior: 'queue',
  },
  behaviors: ['replicaReads', 'configPerf'],
  docs: {
    summary:
      'Stores document chunk embeddings and metadata to run fast Approximate Nearest Neighbor (ANN) similarity search (HNSW / IVFFlat) for RAG and semantic memory.',
    howItWorks:
      'Exact cosine similarity scans every vector (O(N·D)) and melts past ~100K chunks. Vector databases build graph (HNSW) or cluster (IVFFlat) indexes in memory to return top-K nearest neighbors in 5–25 ms. Metadata filters (tenant_id, acl_group, effective_date) restrict the search space to authorized, non-stale documents.',
    tradeoffs: [
      'HNSW delivers 95%+ recall at ~10 ms but consumes ~1.5–2× raw vector bytes in RAM; disk-backed or quantized indexes save cost at slightly higher latency.',
      'Post-filtering RBAC after top-K search causes empty results or leakage — always use pre-filtering or filtered HNSW traversal.',
      'Pure dense vector search misses exact acronyms, SQL codes, and ticket IDs — pair with BM25 Hybrid Search or a Reranker for enterprise RAG.',
    ],
    interviewTips: [
      'Calculate RAM quickly: 10M chunks × 1536 dims × 4 bytes (fp32) ≈ 61 GB raw (~100 GB with HNSW graph overhead) — use halfvec (fp16) or scalar quantization to halve memory.',
      'In BFSI/enterprise RAG, call out document-level RBAC pre-filtering explicitly: never let an LLM see an unauthorized chunk and rely on prompts to hide it.',
    ],
  },
  security: {
    defaultPorts: [5432, 6333, 443],
    threats: [
      'Cross-tenant or unauthorized document retrieval via missing ACL metadata filters',
      'Stale revoked permissions remaining indexed after a user loses access',
    ],
    controls: [
      'Mandatory tenant_id + ACL pre-filtering enforced in query layer (never trusted from LLM)',
      'Sync IAM/ACL updates incrementally to vector metadata and encrypt indexes at rest',
    ],
  },
});

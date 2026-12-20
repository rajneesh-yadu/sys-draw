/**
 * AI HLD problem: Async AI Document Ingestion, Vector Indexing & Continuous Eval Pipeline.
 * Decouples slow PDF parsing, chunking, embedding, and vector upserts behind Object Storage +
 * Kafka + DLQ so document uploads return fast, while serving RBAC-filtered Vector + Reranker
 * queries and running continuous LLM regression evaluations asynchronously.
 */
import { defineProblem } from '../../define';
import { broken, company, design, scenario, STACK, TB } from '../kit';

const autoscale = (min: number, max: number) => ({ min, max, targetUtil: 0.65, warmupSec: 60 });

const reference = design()
  .group('use1', 'region', 'US East', { regionId: 'us-east' })
  .group('vpc', 'vpc', 'Knowledge Pipeline VPC', { parent: 'use1' })
  .group('dmz', 'subnet', 'DMZ (ingress)', { parent: 'vpc', zone: 'dmz' })
  .group('svc', 'cluster', 'Ingestion & Query Cluster', { parent: 'vpc', zone: 'private' })
  .group('data', 'subnet', 'Storage & Vector Subnet', { parent: 'vpc', zone: 'data' })

  .node('client', 'client.app', 'Knowledge Admins & Users', [0, 2], { type: 'browser' })
  .node('apigw', 'network.api-gateway', 'API Gateway', [1, 2], {
    type: 'managed',
    group: 'dmz',
    config: { authMode: 'jwt', rateLimitRps: 5000, burst: 10_000, timeoutMs: 12_000 },
  })
  .node('upload_api', 'compute.app-server', 'Document Upload & Query API', [2, 2], {
    type: 'medium',
    replicas: 3,
    group: 'svc',
    autoscale: autoscale(2, 8),
  })
  .node('blob', 'storage.object', 'Raw Document Store (S3)', [3, 0], {
    type: 'managed',
    group: 'data',
  })
  .node('stream', 'messaging.stream', 'Document Events (Kafka)', [4, 0], {
    type: 'medium',
    replicas: 3,
    group: 'svc',
    config: { partitions: 12 },
  })
  .node('ingest', 'ai.ingestion-pipeline', 'Chunking & Ingestion Workers', [5, 0], {
    type: 'medium',
    replicas: 3,
    group: 'svc',
    autoscale: autoscale(2, 12),
    config: {
      chunkSizeTokens: 512,
      chunkOverlap: 64,
      strategy: 'parent-child',
      incrementalUpsert: true,
    },
  })
  .node('dlq', 'messaging.dead-letter-queue', 'Corrupt Docs DLQ', [6, 0], {
    type: 'managed',
    group: 'svc',
  })
  .node('embed', 'ai.embedding-service', 'Embedding Service', [5, 1], {
    type: 'medium',
    replicas: 3,
    group: 'svc',
    config: { dimensions: '1536', batchSize: 32 },
  })
  .node('vdb', 'ai.vector-db', 'Vector Index (pgvector HNSW)', [4, 2], {
    type: 'mem-large',
    replicas: 2,
    group: 'data',
    config: { indexType: 'hnsw', dimensions: '1536', documentRbac: true, readReplicas: 2 },
  })
  .node('rerank', 'ai.reranker', 'Cross-Encoder Reranker', [5, 2], {
    type: 'small',
    replicas: 2,
    group: 'svc',
    config: { topKIn: 40, topKOut: 6, modelSize: 'fast' },
  })
  .node('guard', 'ai.guardrails', 'AI Guardrails', [3, 3], {
    type: 'managed',
    group: 'svc',
    config: {
      piiRedaction: true,
      promptInjectionFilter: true,
      outputSchemaCheck: true,
      mode: 'block',
    },
  })
  .node('llmgw', 'ai.llm-gateway', 'LLM Gateway', [4, 3], {
    type: 'small',
    replicas: 2,
    group: 'svc',
    config: {
      tokenRateLimitKpm: 1000,
      fallbackEnabled: true,
      streaming: true,
      promptRouting: 'static',
    },
  })
  .node('llm', 'ai.llm-api', 'Hosted LLM API (Synthesis + Eval)', [5, 3], {
    type: 'managed',
    replicas: 3,
    group: 'svc',
    config: {
      modelTier: 'balanced',
      avgInputTokens: 2500,
      avgOutputTokens: 350,
      rpmLimit: 4000,
      streaming: true,
    },
  })
  .node('evals', 'ai.llm-observability', 'Continuous RAG Eval Store', [6, 2], {
    type: 'small',
    replicas: 2,
    group: 'svc',
    config: { onlineEvalSampleRate: 0.15, piiMasking: true, retentionDays: 90 },
  })

  .edge('client', 'apigw', STACK.sse)
  .edge('apigw', 'upload_api', STACK.svc, { config: { timeoutMs: 15_000 } })
  .edge('upload_api', 'blob', STACK.internal)
  .edge('upload_api', 'stream', STACK.kafka, { async: true })
  .edge('stream', 'ingest', STACK.kafka, { async: true })
  .edge('ingest', 'dlq', STACK.internal, { async: true })
  .edge('ingest', 'embed', STACK.internal)
  .edge('ingest', 'vdb', STACK.postgres)
  .edge('upload_api', 'embed', STACK.internal)
  .edge('upload_api', 'vdb', STACK.postgres)
  .edge('upload_api', 'rerank', STACK.internal)
  .edge('upload_api', 'guard', STACK.internal, { config: { timeoutMs: 12_000 } })
  .edge('guard', 'llmgw', STACK.internal, { config: { timeoutMs: 11_000 } })
  .edge('llmgw', 'llm', STACK.sse, { config: { timeoutMs: 10_000 } })
  .edge('upload_api', 'evals', STACK.internal, { async: true })
  .build();

export default defineProblem({
  id: 'problem.ai-doc-eval-pipeline',
  title: 'Async AI Document Ingestion & Continuous Eval Pipeline',
  level: 3,
  tags: [
    'ai',
    'rag',
    'ingestion',
    'vector-db',
    'evals',
    'reranker',
    'async',
    company('databricks'),
    company('notion'),
  ],
  requirements: {
    functional: [
      'Accept multi-MB PDFs/Docs, persist raw originals in Object Storage, and return an immediate async ingestion ACK.',
      'Parse, parent-child chunk, embed, and incrementally upsert chunks into a Vector DB with document ACLs, routing malformed files to a DLQ.',
      'Serve live grounded queries using vector retrieval + Cross-Encoder Reranker + Guardrails + LLM Gateway.',
      'Capture scrubbed traces and run continuous faithfulness/recall evaluations asynchronously.',
    ],
    nonFunctional: [
      'Upload ACK stays fast even during bulk corpus refreshes; live RAG completion p99 < 5,000 ms.',
      'No ghost chunks after document deletion/revocation (incremental hash-based upsert + tombstones) and document RBAC enforced.',
      'High availability (≥ 99.9%) with poison-document isolation via DLQ and multi-provider LLM fallback.',
    ],
  },
  scale: { dau: 30_000, readWriteRatio: 5, dataSizeBytes: 5 * TB },
  scenario: scenario({
    usersByRegion: { 'north-america': 4000 },
    peakMultiplier: 2,
    payloadBytes: { req: 4_000, res: 6_000 },
    flows: [
      {
        key: 'upload',
        name: 'Document upload → S3 + async Kafka ingestion',
        share: 0.25,
        rpsPerUser: 0.01,
        op: 'write',
        path: ['client', 'apigw', 'upload_api', 'blob', 'stream', 'ingest', 'embed', 'vdb'],
      },
      {
        key: 'query',
        name: 'Grounded knowledge query (Vector + Reranker + Guardrails + LLM)',
        share: 0.75,
        rpsPerUser: 0.01,
        op: 'read',
        path: ['client', 'apigw', 'upload_api', 'embed', 'vdb', 'rerank', 'guard', 'llmgw', 'llm'],
      },
    ],
  }),
  hints: [
    'Decouple slow OCR/PDF parsing and batch embedding from the upload HTTP request using Object Storage + Kafka + dedicated Ingestion Workers.',
    'Connect a Dead-Letter Queue (DLQ) to the ingestion workers so one password-protected or corrupt PDF never stalls a Kafka partition.',
    'Use parent-child chunking plus a Cross-Encoder Reranker so vector retrieval stays precise without flooding the LLM prompt.',
    'Keep documentRbac = true on the Vector DB and track doc_id hashes so edits/deletes clean up stale chunks cleanly.',
  ],
  referenceSolutions: [reference],
  rubric: [
    { slo: { metric: 'p99', op: 'lt', value: 5000, flowId: 'flow_query' }, weight: 3 },
    { slo: { metric: 'availability', op: 'gte', value: 0.999 }, weight: 2 },
    { ruleId: 'rule.ai-rag-no-rbac', weight: 3 },
    { ruleId: 'rule.ai-rag-no-rerank-or-hybrid', weight: 2 },
    { ruleId: 'rule.ai-missing-guardrails', weight: 2 },
    { ruleId: 'rule.ai-single-provider-spof', weight: 2 },
    { ruleId: 'rule.db-internet-reachable', weight: 2 },
  ],
  debugVariants: [
    {
      id: 'vector-rbac-off',
      title: 'Revoked private documents remain searchable across teams',
      graph: broken(reference, (g) => {
        g.node('vdb').config = { ...g.node('vdb').config, documentRbac: false };
      }),
      expectedFix:
        'documentRbac was turned off on the Vector Index, allowing cross-team retrieval. Re-enable documentRbac = true.',
      fixedWhenRulesPass: ['rule.ai-rag-no-rbac'],
    },
    {
      id: 'eval-gateway-no-fallback',
      title: 'Provider rate-limit spikes halt both queries and evals',
      graph: broken(reference, (g) => {
        g.node('llmgw').config = { ...g.node('llmgw').config, fallbackEnabled: false };
      }),
      expectedFix:
        'Fallback routing was disabled on the LLM Gateway. Re-enable fallbackEnabled = true so queries fail over smoothly during upstream 429 bursts.',
      fixedWhenRulesPass: ['rule.ai-single-provider-spof'],
    },
  ],
  docs: {
    summary:
      'Design an asynchronous AI knowledge ingestion pipeline with Object Storage, Kafka, DLQ, parent-child chunking, RBAC-enforced vector indexing, reranking, and continuous evals.',
  },
});

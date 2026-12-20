/**
 * AI HLD problem: Enterprise Policy & BFSI RAG Assistant with document-level RBAC,
 * Hybrid Search (BM25 + vector RRF), Cross-Encoder Reranker, tenant-scoped Semantic Cache,
 * inline PII/injection Guardrails, LLM Gateway failover, and async telemetry/evals.
 */
import { defineProblem } from '../../define';
import { broken, company, design, GB, scenario, STACK } from '../kit';

const autoscale = (min: number, max: number) => ({ min, max, targetUtil: 0.65, warmupSec: 60 });

const reference = design()
  .group('use1', 'region', 'US East', { regionId: 'us-east' })
  .group('vpc', 'vpc', 'Enterprise AI VPC', { parent: 'use1' })
  .group('dmz', 'subnet', 'DMZ (public entry)', { parent: 'vpc', zone: 'dmz' })
  .group('svc', 'cluster', 'AI Services Cluster', { parent: 'vpc', zone: 'private' })
  .group('data', 'subnet', 'Protected Data & Index Subnet', { parent: 'vpc', zone: 'data' })

  .node('client', 'client.app', 'Employees & Analysts', [0, 2], { type: 'browser' })
  .node('apigw', 'network.api-gateway', 'API Gateway', [1, 2], {
    type: 'managed',
    group: 'dmz',
    config: { authMode: 'oauth2', rateLimitRps: 5000, burst: 10_000, timeoutMs: 15_000 },
  })
  .node('api', 'compute.app-server', 'RAG Orchestrator API', [2, 2], {
    type: 'medium',
    replicas: 3,
    group: 'svc',
    autoscale: autoscale(2, 10),
  })
  .node('scache', 'ai.semantic-cache', 'Semantic Cache (Tenant-Scoped)', [3, 0], {
    type: 'mem-large',
    group: 'data',
    config: {
      similarityThreshold: 0.94,
      keyCount: 250_000,
      avgItemBytes: 8192,
      ttlSec: 3600,
      tenantScoped: true,
    },
  })
  .node('embed', 'ai.embedding-service', 'Query Embedding Service', [3, 1], {
    type: 'small',
    replicas: 2,
    group: 'svc',
    config: { dimensions: '1536', batchSize: 1 },
  })
  .node('hybrid', 'ai.hybrid-search', 'Hybrid Index (BM25 + Vector)', [4, 1], {
    type: 'mem-large',
    replicas: 2,
    group: 'data',
    config: { bm25Weight: 0.4, rrfEnabled: true, documentRbac: true, shards: 2 },
  })
  .node('rerank', 'ai.reranker', 'Cross-Encoder Reranker', [4, 2], {
    type: 'small',
    replicas: 2,
    group: 'svc',
    config: { topKIn: 40, topKOut: 6, modelSize: 'fast' },
  })
  .node('guard', 'ai.guardrails', 'AI Guardrails (PII + Injection)', [3, 3], {
    type: 'managed',
    group: 'svc',
    config: {
      piiRedaction: true,
      promptInjectionFilter: true,
      outputSchemaCheck: true,
      mode: 'block',
    },
  })
  .node('llmgw', 'ai.llm-gateway', 'LLM Gateway (Multi-Region Fallback)', [4, 3], {
    type: 'medium',
    replicas: 2,
    group: 'svc',
    config: {
      tokenRateLimitKpm: 1000,
      fallbackEnabled: true,
      streaming: true,
      promptRouting: 'complexity-tiered',
    },
  })
  .node('llm', 'ai.llm-api', 'Hosted LLM API', [5, 3], {
    type: 'managed',
    replicas: 3,
    group: 'svc',
    config: {
      modelTier: 'balanced',
      avgInputTokens: 3200,
      avgOutputTokens: 450,
      rpmLimit: 6000,
      streaming: true,
    },
  })
  .node('evals', 'ai.llm-observability', 'LLM Evals & OTel Telemetry', [5, 1], {
    type: 'small',
    replicas: 2,
    group: 'svc',
    config: { onlineEvalSampleRate: 0.1, piiMasking: true, retentionDays: 90 },
  })

  .edge('client', 'apigw', STACK.sse)
  .edge('apigw', 'api', STACK.svc, { config: { timeoutMs: 15_000 } })
  .edge('api', 'scache', STACK.redis)
  .edge('api', 'embed', STACK.internal)
  .edge('api', 'hybrid', STACK.internal)
  .edge('api', 'rerank', STACK.internal)
  .edge('api', 'guard', STACK.internal, { config: { timeoutMs: 12_000 } })
  .edge('guard', 'llmgw', STACK.internal, { config: { timeoutMs: 11_000 } })
  .edge('llmgw', 'llm', STACK.sse, { config: { timeoutMs: 10_000 } })
  .edge('api', 'evals', STACK.internal, { async: true })
  .build();

export default defineProblem({
  id: 'problem.ai-enterprise-rag',
  title: 'Enterprise RAG Assistant with RBAC & Citations',
  level: 3,
  tags: [
    'ai',
    'rag',
    'hybrid-search',
    'reranker',
    'rbac',
    'guardrails',
    'semantic-cache',
    company('jpmc'),
    company('anthropic'),
  ],
  requirements: {
    functional: [
      'Answer employee and analyst questions grounded in 5M+ internal policy, compliance, and technical documents with inline citations.',
      'Enforce strict document-level RBAC so users can only retrieve passages from folders/tenants they are authorized to read.',
      'Support exact lookups (policy IDs, error codes) alongside paraphrased natural-language queries.',
      'Stream answers over SSE and log scrubbed traces for continuous hallucination/faithfulness evaluation.',
    ],
    nonFunctional: [
      'Peak ~120 queries/s across 50K daily enterprise users; full RAG completion p99 < 5,000 ms and semantic-cache FAQ p99 < 250 ms.',
      'Zero PII leakage to external LLM APIs and inline prompt-injection blocking before generation.',
      'Resilient to single-provider HTTP 429 rate limits via LLM Gateway fallback routing; availability ≥ 99.9%.',
    ],
  },
  scale: { dau: 50_000, readWriteRatio: 20, dataSizeBytes: 500 * GB },
  scenario: scenario({
    usersByRegion: { 'north-america': 6000 },
    peakMultiplier: 2,
    payloadBytes: { req: 2_000, res: 8_000 },
    flows: [
      {
        key: 'rag',
        name: 'Grounded RAG query (Hybrid + Rerank + Guardrails + LLM)',
        share: 0.65,
        rpsPerUser: 0.01,
        op: 'read',
        path: ['client', 'apigw', 'api', 'embed', 'hybrid', 'rerank', 'guard', 'llmgw', 'llm'],
      },
      {
        key: 'cached_faq',
        name: 'Repeat policy FAQ (Semantic Cache hit)',
        share: 0.35,
        rpsPerUser: 0.01,
        op: 'read',
        path: ['client', 'apigw', 'api', { key: 'scache', op: 'read', cacheable: true }],
      },
    ],
  }),
  hints: [
    'Pure vector search misses exact policy IDs and acronyms — combine BM25 + HNSW vectors in a Hybrid Search Index (RRF), then narrow top-40 down to top-6 with a Cross-Encoder Reranker.',
    'Never trust the system prompt to hide confidential documents: enforce documentRbac = true as a pre-filter inside the retrieval index.',
    'Place an AI Guardrails Proxy in block mode (with PII redaction + prompt-injection detection) and an LLM Gateway with fallbackEnabled = true ahead of any external Hosted LLM API.',
    'Add a tenant-scoped Semantic Cache for repeat policy FAQs, and push prompt/citation telemetry asynchronously to LLM Evals so observability never slows user queries.',
  ],
  referenceSolutions: [reference],
  rubric: [
    { slo: { metric: 'p99', op: 'lt', value: 5000, flowId: 'flow_rag' }, weight: 3 },
    { slo: { metric: 'p99', op: 'lt', value: 250, flowId: 'flow_cached_faq' }, weight: 2 },
    { slo: { metric: 'availability', op: 'gte', value: 0.999 }, weight: 2 },
    { ruleId: 'rule.ai-rag-no-rbac', weight: 3 },
    { ruleId: 'rule.ai-missing-guardrails', weight: 3 },
    { ruleId: 'rule.ai-single-provider-spof', weight: 2 },
    { ruleId: 'rule.plaintext-edge', weight: 1 },
  ],
  debugVariants: [
    {
      id: 'rag-rbac-disabled',
      title: 'HR & restricted audit docs leak into analyst answers',
      graph: broken(reference, (g) => {
        g.node('hybrid').config = { ...g.node('hybrid').config, documentRbac: false };
      }),
      expectedFix:
        'Document-level RBAC pre-filtering was turned off on the Hybrid Search Index, allowing chunks from restricted departments to enter the LLM prompt. Re-enable documentRbac = true on the Hybrid Index.',
      fixedWhenRulesPass: ['rule.ai-rag-no-rbac'],
    },
    {
      id: 'guardrails-audit-only',
      title: 'Customer PII reaches external LLM unredacted',
      graph: broken(reference, (g) => {
        g.node('guard').config = {
          ...g.node('guard').config,
          piiRedaction: false,
          mode: 'audit',
        };
      }),
      expectedFix:
        'The AI Guardrails Proxy was left in audit-only mode with PII redaction off, so raw PII flows straight to the external Hosted LLM API. Turn on piiRedaction and switch mode back to "block".',
      fixedWhenRulesPass: ['rule.ai-missing-guardrails'],
    },
  ],
  docs: {
    summary:
      'Design a regulated enterprise RAG assistant with RBAC-filtered hybrid search, cross-encoder reranking, tenant-scoped semantic caching, PII guardrails, and LLM gateway failover.',
  },
});

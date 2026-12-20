import { z } from 'zod';
import { defineComponent } from '../../define';
import { MEMORY_OPTIMISED_INSTANCES } from '../../presets';
import { scalingHelp } from '../../scaling-help';

export default defineComponent({
  id: 'ai.semantic-cache',
  name: 'Semantic Cache',
  category: 'ai',
  tags: ['ai', 'cache', 'semantic-cache', 'redis', 'llm', 'cost-optimization'],
  icon: 'zap',
  providerNames: {
    aws: 'ElastiCache Valkey / Redis Vector',
    gcp: 'Memorystore Redis Vector',
    azure: 'Azure Managed Redis Vector',
  },
  ports: [
    { id: 'in', direction: 'in', protocols: ['resp', 'http2', 'http1', 'tls13', 'tcp'] },
  ],
  configSchema: z
    .object({
      similarityThreshold: z
        .number()
        .min(0.7)
        .max(0.99)
        .describe(
          'Cosine similarity cutoff (0.92–0.96 typical): higher avoids wrong-answer collisions; lower raises hit rate',
        ),
      keyCount: z
        .number()
        .int()
        .min(1)
        .max(1e9)
        .describe('Distinct canonical user prompts in the working set'),
      avgItemBytes: z
        .number()
        .int()
        .min(256)
        .max(10_000_000)
        .describe('Average cached entry size (query embedding vector + generated response text)'),
      ttlSec: z
        .number()
        .int()
        .min(30)
        .max(2_592_000)
        .describe('Entry TTL in seconds (invalidate earlier when underlying RAG documents change)'),
      tenantScoped: z
        .boolean()
        .describe('Partition semantic lookups by tenant/RBAC group so cached answers never cross permission boundaries'),
    })
    .meta(
      scalingHelp({
        replicas: 'In-memory vector cache replicas serving sub-10 ms semantic lookup hits.',
        instanceType: 'Memory size determines how many prompt embeddings + responses fit in RAM.',
      }),
    ),
  defaults: {
    similarityThreshold: 0.94,
    keyCount: 500_000,
    avgItemBytes: 8192,
    ttlSec: 3600,
    tenantScoped: true,
  },
  instanceTypes: [...MEMORY_OPTIMISED_INSTANCES],
  perf: {
    serviceTimeMs: { read: 6, write: 10 },
    maxConcurrencyPerInstance: 500,
    scaleCurve: 'linear',
    saturationBehavior: 'queue',
  },
  behaviors: ['cache', 'configPerf'],
  docs: {
    summary:
      'Caches prior LLM responses keyed by prompt embedding similarity so paraphrased repeat questions return in ~10 ms at $0 LLM token cost.',
    howItWorks:
      'Instead of exact-string hashing, the cache embeds an incoming query and searches recent cached embeddings within the same tenant/RBAC namespace. If cosine similarity exceeds the threshold (e.g. ≥ 0.94), the cached answer returns immediately without calling the LLM. On a miss, the full RAG/LLM path runs and stores the new (embedding, answer) pair with a TTL.',
    tradeoffs: [
      'Even a 30–50% hit rate cuts LLM spend and p50 latency dramatically on FAQ/support workloads, but is risky on personalized or time-sensitive queries ("what is my balance?").',
      'Setting the similarity threshold too low (< 0.90) causes false hits where "cancel order" matches "check order".',
      'Must be scoped by user permissions/tenant — sharing one global semantic cache across roles causes severe data leaks.',
    ],
    interviewTips: [
      'Always call out TWO guardrails for semantic caches: (1) tenant + ACL namespace partitioning, and (2) bypassing the cache for personalized/transactional prompts.',
      'Show the ROI math: a 40% semantic cache hit rate on a 1,000 ms LLM call cuts both LLM spend and mean latency by ~40% while improving p50 dramatically.',
    ],
  },
  security: {
    defaultPorts: [6379, 6380],
    threats: [
      'Cross-tenant data leakage when User B hits a cached answer generated from User A’s private docs',
      'Cache poisoning with adversarial prompt/response pairs',
    ],
    controls: [
      'Mandatory tenant_id + role_hash filter on every semantic cache lookup',
      'Invalidate cache namespaces on document ACL changes or corpus updates',
    ],
  },
});

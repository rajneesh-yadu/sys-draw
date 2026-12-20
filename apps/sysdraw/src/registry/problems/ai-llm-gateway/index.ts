/**
 * AI HLD problem: Multi-Tenant Enterprise LLM Gateway providing per-tenant token quotas,
 * PII/injection guardrails, semantic caching for repeat prompts, complexity-tiered routing
 * between self-hosted vLLM GPUs (fast/cheap) and hosted frontier LLM APIs (with fallback),
 * and async token/eval metering.
 */
import { defineProblem } from '../../define';
import { broken, company, design, GB, scenario, STACK } from '../kit';

const autoscale = (min: number, max: number) => ({ min, max, targetUtil: 0.65, warmupSec: 60 });

const reference = design()
  .group('use1', 'region', 'US East', { regionId: 'us-east' })
  .group('vpc', 'vpc', 'AI Platform VPC', { parent: 'use1' })
  .group('dmz', 'subnet', 'DMZ (ingress)', { parent: 'vpc', zone: 'dmz' })
  .group('svc', 'cluster', 'Gateway & Inference Cluster', { parent: 'vpc', zone: 'private' })
  .group('data', 'subnet', 'Cache & Quota State Subnet', { parent: 'vpc', zone: 'data' })

  .node('client', 'client.app', 'Internal Product Teams & Apps', [0, 2], { type: 'browser' })
  .node('apigw', 'network.api-gateway', 'Edge API Gateway', [1, 2], {
    type: 'managed',
    group: 'dmz',
    config: { authMode: 'api-key', rateLimitRps: 10_000, burst: 20_000, timeoutMs: 15_000 },
  })
  .node('guard', 'ai.guardrails', 'AI Guardrails Proxy', [2, 2], {
    type: 'managed',
    group: 'svc',
    config: {
      piiRedaction: true,
      promptInjectionFilter: true,
      outputSchemaCheck: true,
      mode: 'block',
    },
  })
  .node('llmgw', 'ai.llm-gateway', 'Multi-Tenant LLM Gateway', [3, 2], {
    type: 'large',
    replicas: 3,
    group: 'svc',
    autoscale: autoscale(2, 12),
    config: {
      tokenRateLimitKpm: 1500,
      fallbackEnabled: true,
      streaming: true,
      promptRouting: 'complexity-tiered',
    },
  })
  .node('scache', 'ai.semantic-cache', 'Tenant-Scoped Semantic Cache', [4, 0], {
    type: 'mem-large',
    group: 'data',
    config: {
      similarityThreshold: 0.95,
      keyCount: 500_000,
      avgItemBytes: 8192,
      ttlSec: 3600,
      tenantScoped: true,
    },
  })
  .node('vllm', 'ai.gpu-inference', 'Self-Hosted vLLM (8B FP8)', [4, 2], {
    type: 'gpu-a100',
    replicas: 3,
    group: 'svc',
    config: { modelSizeB: '8b', continuousBatching: true, quantization: 'fp8', kvCacheGb: 48 },
  })
  .node('llm', 'ai.llm-api', 'Hosted Frontier LLM API', [4, 3], {
    type: 'managed',
    replicas: 3,
    group: 'svc',
    config: {
      modelTier: 'balanced',
      avgInputTokens: 2400,
      avgOutputTokens: 450,
      rpmLimit: 6000,
      streaming: true,
    },
  })
  .node('evals', 'ai.llm-observability', 'Token Billing & Quality Evals', [5, 1], {
    type: 'medium',
    replicas: 2,
    group: 'svc',
    config: { onlineEvalSampleRate: 0.08, piiMasking: true, retentionDays: 90 },
  })

  .edge('client', 'apigw', STACK.sse)
  .edge('apigw', 'guard', STACK.svc, { config: { timeoutMs: 15_000 } })
  .edge('guard', 'llmgw', STACK.internal, { config: { timeoutMs: 12_000 } })
  .edge('llmgw', 'scache', STACK.internal)
  .edge('llmgw', 'vllm', STACK.sse, { config: { timeoutMs: 6_000 } })
  .edge('llmgw', 'llm', STACK.sse, { config: { timeoutMs: 10_000 } })
  .edge('llmgw', 'evals', STACK.internal, { async: true })
  .build();

export default defineProblem({
  id: 'problem.ai-llm-gateway',
  title: 'Multi-Tenant Enterprise LLM Gateway & Model Router',
  level: 4,
  tags: [
    'ai',
    'llm',
    'gateway',
    'vllm',
    'gpu',
    'semantic-cache',
    'guardrails',
    company('stripe'),
    company('cloudflare'),
  ],
  requirements: {
    functional: [
      'Provide a single unified endpoint for 50+ internal engineering teams with virtual keys and per-tenant token-per-minute (TPM) budgets.',
      'Route simple classification/extraction prompts to self-hosted FP8 vLLM GPUs and complex reasoning prompts to hosted frontier LLM APIs.',
      'Fail over automatically across model providers/regions when upstream HTTP 429 rate limits or 5xx errors occur.',
      'Enforce centralized PII redaction, prompt-injection blocking, semantic caching, and async per-tenant token metering.',
    ],
    nonFunctional: [
      'Peak ~200 inference requests/s across tenants; semantic-cache (with guardrails) p99 < 400 ms, self-hosted vLLM p99 < 1,200 ms, frontier LLM p99 < 5,000 ms.',
      'No single hosted provider outage can take down platform teams; availability ≥ 99.95%.',
      'Zero raw PII leaves the VPC or reaches billing/eval logs.',
    ],
  },
  scale: { dau: 100_000, readWriteRatio: 10, dataSizeBytes: 300 * GB },
  scenario: scenario({
    usersByRegion: { 'north-america': 10_000 },
    peakMultiplier: 2,
    payloadBytes: { req: 2_000, res: 5_000 },
    flows: [
      {
        key: 'vllm_fast',
        name: 'Tier-1 fast tasks (Self-Hosted vLLM FP8)',
        share: 0.45,
        rpsPerUser: 0.01,
        op: 'read',
        path: ['client', 'apigw', 'guard', 'llmgw', 'vllm'],
      },
      {
        key: 'frontier',
        name: 'Tier-2 complex reasoning (Hosted Frontier LLM)',
        share: 0.3,
        rpsPerUser: 0.01,
        op: 'read',
        path: ['client', 'apigw', 'guard', 'llmgw', 'llm'],
      },
      {
        key: 'cached',
        name: 'Repeated prompts (Tenant Semantic Cache hit)',
        share: 0.25,
        rpsPerUser: 0.01,
        op: 'read',
        path: ['client', 'apigw', 'guard', 'llmgw', { key: 'scache', op: 'read', cacheable: true }],
      },
    ],
  }),
  hints: [
    'Rate limit on tokens-per-minute (TPM), not just HTTP RPS — a single 50k-token prompt consumes the same GPU/API capacity as 100 small prompts.',
    'Use complexity-tiered routing to send predictable high-volume tasks to self-hosted vLLM GPUs (continuousBatching = true + FP8 quantization) and reserve hosted frontier APIs for hard reasoning.',
    'Always enable fallbackEnabled = true on the LLM Gateway so provider 429s or regional outages shift traffic automatically.',
    'Centralize PII redaction and prompt-injection checks in one blocking AI Guardrails Proxy ahead of routing, and emit billing/eval spans asynchronously.',
  ],
  referenceSolutions: [reference],
  rubric: [
    { slo: { metric: 'p99', op: 'lt', value: 1200, flowId: 'flow_vllm_fast' }, weight: 2 },
    { slo: { metric: 'p99', op: 'lt', value: 5000, flowId: 'flow_frontier' }, weight: 3 },
    { slo: { metric: 'p99', op: 'lt', value: 400, flowId: 'flow_cached' }, weight: 2 },
    { slo: { metric: 'availability', op: 'gte', value: 0.9995 }, weight: 2 },
    { ruleId: 'rule.ai-single-provider-spof', weight: 3 },
    { ruleId: 'rule.ai-missing-guardrails', weight: 3 },
    { ruleId: 'rule.plaintext-edge', weight: 1 },
  ],
  debugVariants: [
    {
      id: 'gateway-fallback-off',
      title: 'Upstream 429 quota spikes cause platform-wide AI outages',
      graph: broken(reference, (g) => {
        g.node('llmgw').config = { ...g.node('llmgw').config, fallbackEnabled: false };
      }),
      expectedFix:
        'Multi-provider fallback routing was disabled on the LLM Gateway, turning any single provider 429 or 5xx event into user-facing failures. Re-enable fallbackEnabled = true on the LLM Gateway.',
      fixedWhenRulesPass: ['rule.ai-single-provider-spof'],
    },
    {
      id: 'guardrails-injection-off',
      title: 'Prompt injection payloads bypass the gateway firewall',
      graph: broken(reference, (g) => {
        g.node('guard').config = { ...g.node('guard').config, promptInjectionFilter: false };
      }),
      expectedFix:
        'Prompt-injection filtering was disabled on the AI Guardrails Proxy. Turn promptInjectionFilter back on in blocking mode.',
      fixedWhenRulesPass: ['rule.ai-missing-guardrails'],
    },
  ],
  docs: {
    summary:
      'Design a multi-tenant AI gateway combining PII guardrails, TPM quotas, semantic caching, tiered routing across self-hosted vLLM GPUs and hosted frontier APIs, and automatic provider failover.',
  },
});

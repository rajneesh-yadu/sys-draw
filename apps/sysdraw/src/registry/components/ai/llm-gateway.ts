import { z } from 'zod';
import { defineComponent } from '../../define';
import { GENERAL_PURPOSE_INSTANCES } from '../../presets';
import { scalingHelp } from '../../scaling-help';

export default defineComponent({
  id: 'ai.llm-gateway',
  name: 'LLM Gateway',
  category: 'ai',
  tags: ['ai', 'llm', 'gateway', 'router', 'fallback', 'rate-limiter', 'load-balancer', 'managed'],
  icon: 'route',
  providerNames: {
    aws: 'Bedrock Gateway / API Gateway AI',
    gcp: 'Apigee AI Gateway',
    azure: 'Azure AI Gateway (APIM)',
  },
  ports: [
    { id: 'in', direction: 'in', protocols: ['http2', 'http1', 'sse', 'grpc', 'tls13', 'tcp'] },
    { id: 'models', direction: 'out', protocols: ['http2', 'http1', 'sse', 'grpc', 'tls13', 'tcp'] },
  ],
  configSchema: z
    .object({
      tokenRateLimitKpm: z
        .number()
        .int()
        .min(10)
        .max(100_000)
        .describe('Per-tenant token quota in thousands of tokens per minute (KPM)'),
      fallbackEnabled: z
        .boolean()
        .describe(
          'Automatically fail over to a secondary model/region on HTTP 429 rate-limit or 5xx outage',
        ),
      streaming: z
        .boolean()
        .describe('Stream tokens back over SSE so users see first token quickly (lower TTFT)'),
      promptRouting: z
        .enum(['static', 'complexity-tiered', 'cost-aware'])
        .describe(
          'Route simple prompts to small/cheap models and complex reasoning prompts to frontier models',
        )
        .meta({
          perfEffect: {
            'complexity-tiered': {
              read: 1.05,
              readAddMs: 4,
              why: 'lightweight intent classifier inspects prompt before choosing model tier',
            },
            'cost-aware': {
              read: 1.05,
              readAddMs: 3,
              why: 'checks tenant budget and active provider quota before routing',
            },
          },
        }),
    })
    .meta(
      scalingHelp({
        replicas:
          'Stateless gateway proxy instances handling token accounting, retries, and provider fallback.',
        autoscale: 'Scale out on open SSE connections or gateway CPU utilization.',
      }),
    ),
  defaults: {
    tokenRateLimitKpm: 500,
    fallbackEnabled: true,
    streaming: true,
    promptRouting: 'complexity-tiered',
  },
  instanceTypes: [...GENERAL_PURPOSE_INSTANCES],
  perf: {
    serviceTimeMs: { read: 4, write: 5 },
    maxConcurrencyPerInstance: 2000,
    scaleCurve: 'linear',
    saturationBehavior: 'reject',
  },
  behaviors: ['loadBalancer', 'configPerf'],
  docs: {
    summary:
      'Central AI proxy sitting between services and LLM providers to enforce per-tenant token quotas, multi-provider failover, prompt routing, and unified cost tracking.',
    howItWorks:
      'Applications call one OpenAI/Anthropic-compatible endpoint instead of hard-coding vendor SDKs. The gateway authenticates the caller, counts prompt and completion tokens against tenant TPM/RPM budgets, optionally routes simple requests to smaller models, and fails over to a backup region or provider when a primary model returns HTTP 429 or 5xx.',
    tradeoffs: [
      'Eliminates vendor lock-in and scattered API keys, but becomes a critical tier-0 hop that must stay multi-AZ and low overhead.',
      'Token counting before the response finishes requires estimating input tokens up front and reconciling completion tokens on stream close.',
      'Fallback across different model families can subtly change JSON formatting or prompt adherence unless prompts are tested against the backup.',
    ],
    interviewTips: [
      'Explain why standard HTTP RPS rate limiting fails for LLMs: one 50k-token request costs 100× a 500-token request — rate limit on tokens-per-minute (TPM), not just RPM.',
      'Always pair an LLM Gateway with semantic caching and PII guardrails on the same ingress path.',
    ],
  },
  security: {
    defaultPorts: [443],
    threats: [
      'Stolen tenant API keys draining LLM spend',
      'Prompt payloads logged in plaintext with sensitive customer PII',
    ],
    controls: [
      'Centralize provider credentials in KMS/Vault; issue scoped virtual tenant keys',
      'Enforce hard per-tenant dollar/token budgets and redact PII before logging',
    ],
  },
});

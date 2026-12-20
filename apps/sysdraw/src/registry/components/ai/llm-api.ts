import { z } from 'zod';
import { defineComponent } from '../../define';
import { managedPerRequest, scalingHelp } from '../../scaling-help';

export default defineComponent({
  id: 'ai.llm-api',
  name: 'Hosted LLM API',
  category: 'ai',
  tags: ['ai', 'llm', 'foundation-model', 'inference', 'managed', 'external'],
  icon: 'sparkles',
  providerNames: {
    aws: 'Amazon Bedrock',
    gcp: 'Vertex AI Gemini',
    azure: 'Azure OpenAI Service',
  },
  ports: [
    { id: 'in', direction: 'in', protocols: ['http2', 'http1', 'sse', 'tls13', 'tcp'] },
  ],
  configSchema: z
    .object({
      modelTier: z
        .enum(['mini', 'balanced', 'frontier'])
        .describe(
          'Model size tier: mini (~350 ms, cheap), balanced (~900 ms), frontier (~2200 ms, deep reasoning)',
        )
        .meta({
          perfEffect: {
            mini: { read: 0.45, write: 0.45, why: 'smaller model generates tokens ~2× faster' },
            frontier: {
              read: 2.2,
              write: 2.2,
              why: 'large reasoning model has higher TTFT and slower tokens/sec',
            },
          },
        }),
      avgInputTokens: z
        .number()
        .int()
        .min(50)
        .max(200_000)
        .describe('Average prompt + RAG context tokens per request'),
      avgOutputTokens: z
        .number()
        .int()
        .min(20)
        .max(32_000)
        .describe('Average generated output tokens per response'),
      rpmLimit: z
        .number()
        .int()
        .min(10)
        .max(100_000)
        .describe('Provider requests-per-minute quota (higher traffic triggers HTTP 429)'),
      streaming: z
        .boolean()
        .describe('Stream tokens via SSE (cuts perceived latency from full completion to TTFT)'),
    })
    .meta(
      scalingHelp(
        managedPerRequest(
          'hosted foundation model API',
          'Replicas model provisioned throughput units / multi-region endpoints.',
        ),
      ),
    ),
  defaults: {
    modelTier: 'balanced',
    avgInputTokens: 2000,
    avgOutputTokens: 400,
    rpmLimit: 3000,
    streaming: true,
  },
  instanceTypes: [{ id: 'managed', vCpu: 8, memGb: 32, netGbps: 25, costUsdPerHour: 0 }],
  perf: {
    serviceTimeMs: { read: 900, write: 1100 },
    maxConcurrencyPerInstance: 200,
    scaleCurve: 'linear',
    saturationBehavior: 'reject',
  },
  behaviors: ['configPerf'],
  docs: {
    summary:
      'Managed foundation model inference API billed per input/output token, trading zero GPU operations for higher tail latency, RPM/TPM quotas, and external data boundary risk.',
    howItWorks:
      'Requests go through a prefill phase (processing all input tokens in parallel to produce the first token — TTFT) followed by an autoregressive decode phase (one output token per forward pass — TPOT). Long RAG contexts drive prefill latency and input cost; long responses dominate total wall-clock time. Streaming over SSE returns tokens as they decode so users start reading within ~300–600 ms instead of waiting several seconds.',
    tradeoffs: [
      'Zero GPU cluster management and instant access to frontier models, but per-token cost grows quickly at high volume.',
      'Strict provider RPM/TPM quotas and unpredictable tail latency spikes during peak global traffic.',
      'Sending customer data to an external API requires zero-data-retention agreements and PII redaction in regulated industries (BFSI/healthcare).',
    ],
    interviewTips: [
      'Always separate TTFT (time to first token, driven by prompt size) from TPOT (time per output token, driven by decode speed) when discussing LLM latency SLOs.',
      'Never put an uncached, non-streaming LLM call on a high-RPS synchronous hot path without semantic caching and an LLM Gateway fallback.',
    ],
  },
  security: {
    defaultPorts: [443],
    threats: [
      'Sensitive PII or credentials leaking into third-party prompts or training logs',
      'Prompt injection hijacking model instructions or exfiltrating RAG context',
    ],
    controls: [
      'Place an AI Guardrails Proxy in front for PII redaction and prompt-injection filtering',
      'Use VPC private endpoints (PrivateLink / PSC) and zero-data-retention enterprise contracts',
    ],
  },
});

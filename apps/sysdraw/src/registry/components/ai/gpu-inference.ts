import { z } from 'zod';
import { defineComponent } from '../../define';
import { scalingHelp } from '../../scaling-help';

export default defineComponent({
  id: 'ai.gpu-inference',
  name: 'Self-Hosted vLLM / GPU',
  category: 'ai',
  tags: ['ai', 'gpu', 'vllm', 'inference', 'self-hosted', 'llm', 'compute'],
  icon: 'cpu',
  providerNames: {
    aws: 'SageMaker / EC2 GPU (vLLM)',
    gcp: 'GKE GPU / Vertex Prediction',
    azure: 'Azure ML / AKS GPU',
  },
  ports: [
    { id: 'in', direction: 'in', protocols: ['http2', 'http1', 'sse', 'grpc', 'tls13', 'tcp'] },
  ],
  configSchema: z
    .object({
      modelSizeB: z
        .enum(['8b', '32b', '70b'])
        .describe('Model parameter count (larger weights use more VRAM and slow per-token decode)')
        .meta({
          perfEffect: {
            '8b': { read: 0.45, write: 0.45, why: '8B weights decode fast on a single GPU' },
            '70b': {
              read: 2.1,
              write: 2.1,
              why: '70B requires tensor parallelism across GPUs and higher memory bandwidth',
            },
          },
        }),
      continuousBatching: z
        .boolean()
        .describe(
          'PagedAttention + continuous batching (vLLM / TGI): packs active decode streams without waiting for the longest sequence',
        )
        .meta({
          perfEffect: {
            false: {
              read: 2.4,
              write: 2.4,
              why: 'static batching leaves GPUs idle waiting for the slowest completion in each batch',
            },
          },
        }),
      quantization: z
        .enum(['fp16', 'fp8', 'int4'])
        .describe('Weight precision: FP8/INT4 cut VRAM roughly in half and increase token throughput')
        .meta({
          perfEffect: {
            fp8: { read: 0.75, write: 0.75, why: 'FP8 doubles memory bandwidth efficiency on H100/L40S' },
            int4: { read: 0.65, write: 0.65, why: '4-bit weights reduce HBM reads during decode' },
          },
        }),
      kvCacheGb: z
        .number()
        .int()
        .min(4)
        .max(512)
        .describe('GPU VRAM reserved for KV cache (sets maximum concurrent long-context requests)'),
    })
    .meta(
      scalingHelp({
        replicas: 'GPU inference worker replicas behind an L7 load balancer or LLM Gateway.',
        autoscale:
          'GPU cold starts take 2–5 minutes (model weight download + CUDA graph warmup) — keep warm floor replicas.',
        instanceType: 'GPU tier (A10G / A100 / H100) determines VRAM, HBM bandwidth, and hourly cost.',
      }),
    ),
  defaults: {
    modelSizeB: '8b',
    continuousBatching: true,
    quantization: 'fp8',
    kvCacheGb: 32,
  },
  instanceTypes: [
    { id: 'gpu-a10g', vCpu: 8, memGb: 32, netGbps: 25, costUsdPerHour: 1.21 },
    { id: 'gpu-a100', vCpu: 16, memGb: 80, netGbps: 50, costUsdPerHour: 3.67 },
    { id: 'gpu-h100', vCpu: 32, memGb: 160, netGbps: 100, costUsdPerHour: 6.98 },
  ],
  perf: {
    serviceTimeMs: { read: 450, write: 550 },
    maxConcurrencyPerInstance: 64,
    scaleCurve: 'linear',
    saturationBehavior: 'queue',
  },
  behaviors: ['configPerf'],
  docs: {
    summary:
      'Dedicated GPU inference cluster running open-weights models (Llama, Qwen, Mistral) with vLLM / TensorRT-LLM for predictable latency, full data residency, and lower cost at steady high volume.',
    howItWorks:
      'LLM decode is memory-bandwidth bound, not compute bound: each generated token reads all model weights plus the request KV cache from GPU HBM. Serving engines like vLLM use PagedAttention (virtual memory blocks for KV cache) and continuous batching so finished requests immediately free slots for queued prompts, increasing throughput 5–10× over naive batching.',
    tradeoffs: [
      'Complete VPC data residency and predictable flat hourly cost at high utilization, but you pay for idle GPUs during off-peak hours.',
      'Slow autoscaling (minutes to pull multi-GB weights into VRAM) makes traffic spikes painful unless buffered or paired with a hosted API spillover.',
      'Requires MLOps ownership for model updates, quantization quality checks, and GPU capacity reservations.',
    ],
    interviewTips: [
      'Know the build-vs-buy crossover: start with hosted APIs to ship fast, move high-volume narrow tasks (classification, extraction, 8B RAG synthesis) to self-hosted vLLM once steady GPU utilization exceeds ~40–50%.',
      'Mention KV-cache exhaustion: long contexts eat VRAM fast and cap batch concurrency before GPU FLOPs saturate.',
    ],
  },
  security: {
    defaultPorts: [8000, 443],
    threats: [
      'Unauthenticated internal inference port allowing prompt abuse or DoS via huge max_tokens',
      'Cross-tenant prefix-cache timing leaks if prefix caching is shared without tenant isolation',
    ],
    controls: [
      'Private VPC subnet with mTLS from LLM Gateway; cap max_tokens per request',
      'Scope prefix/KV cache namespaces per tenant in regulated deployments',
    ],
  },
});

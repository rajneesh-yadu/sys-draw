import { z } from 'zod';
import { defineComponent } from '../../define';
import { GENERAL_PURPOSE_INSTANCES } from '../../presets';
import { scalingHelp } from '../../scaling-help';

export default defineComponent({
  id: 'ai.llm-observability',
  name: 'LLM Evals & Telemetry',
  category: 'ai',
  tags: ['ai', 'observability', 'evals', 'telemetry', 'langfuse', 'otel', 'monitoring'],
  icon: 'activity',
  providerNames: {
    aws: 'CloudWatch GenAI Observability',
    gcp: 'Cloud Trace + Vertex Eval',
    azure: 'Azure AI Foundry Evaluations',
  },
  ports: [
    { id: 'in', direction: 'in', protocols: ['http2', 'http1', 'grpc', 'kafka-wire', 'tls13', 'tcp'] },
  ],
  configSchema: z
    .object({
      onlineEvalSampleRate: z
        .number()
        .min(0)
        .max(1)
        .describe('Fraction of production traces scored asynchronously for faithfulness, hallucination, and latency'),
      piiMasking: z
        .boolean()
        .describe('Scrub PII from prompt/completion traces before persisting to telemetry storage'),
      retentionDays: z
        .number()
        .int()
        .min(7)
        .max(365)
        .describe('Retention window for prompt traces, token costs, and regression eval datasets'),
    })
    .meta(
      scalingHelp({
        replicas: 'Async telemetry collectors and offline/online evaluation workers (never on the synchronous request path).',
      }),
    ),
  defaults: {
    onlineEvalSampleRate: 0.1,
    piiMasking: true,
    retentionDays: 90,
  },
  instanceTypes: [...GENERAL_PURPOSE_INSTANCES],
  perf: {
    serviceTimeMs: { read: 10, write: 15 },
    maxConcurrencyPerInstance: 500,
    scaleCurve: 'linear',
    saturationBehavior: 'queue',
  },
  behaviors: ['configPerf'],
  docs: {
    summary:
      'Captures OpenTelemetry GenAI traces (prompt versions, retrieved chunks, tool spans, TTFT, token costs) and runs continuous offline + sampled online quality evaluations.',
    howItWorks:
      'LLM systems fail silently with subtle hallucinations rather than HTTP 500s. Services emit async OTel spans (never blocking user responses) capturing input/output tokens, model version, RAG chunk IDs, tool calls, and guardrail verdicts. An async eval pipeline runs golden regression suites in CI and samples live production traffic to track faithfulness, groundedness, and cost-per-task drift.',
    tradeoffs: [
      'Full prompt tracing makes debugging agent loops 10× faster, but storing raw prompts creates a major PII/compliance risk unless scrubbed before ingestion.',
      'Running an LLM-as-a-judge on 100% of live traffic doubles AI cost — evaluate 100% of golden datasets in CI and sample 5–10% of production traffic.',
    ],
    interviewTips: [
      'Break AI evaluation into two loops: (1) offline CI golden-dataset evals gating prompt/model deploys, and (2) sampled async production evals + user feedback thumbs-up/down closing the flywheel.',
      'Track token cost per completed user task (not just per API call) so multi-step agent loops and retry storms show up immediately in cost dashboards.',
    ],
  },
  security: {
    defaultPorts: [4317, 443],
    threats: [
      'Raw customer prompts/PII leaking into observability dashboards accessible to all engineers',
      'Prompt-injection payloads executing in admin trace viewer UIs',
    ],
    controls: [
      'Mask PII before trace export; enforce RBAC on trace payload inspection',
      'Keep telemetry ingestion strictly async so an observability outage never degrades user requests',
    ],
  },
});

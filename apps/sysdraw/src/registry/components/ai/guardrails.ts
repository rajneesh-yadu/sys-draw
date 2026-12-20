import { z } from 'zod';
import { defineComponent } from '../../define';
import { managedHourly, scalingHelp } from '../../scaling-help';

export default defineComponent({
  id: 'ai.guardrails',
  name: 'AI Guardrails Proxy',
  category: 'ai',
  tags: ['ai', 'security', 'guardrails', 'pii', 'prompt-injection', 'compliance', 'managed', 'control:ai-guardrails'],
  icon: 'shield-alert',
  providerNames: {
    aws: 'Amazon Bedrock Guardrails',
    gcp: 'Google Cloud Model Armor',
    azure: 'Azure AI Content Safety',
  },
  ports: [
    { id: 'in', direction: 'in', protocols: ['http2', 'http1', 'sse', 'grpc', 'tls13', 'tcp'] },
    { id: 'out', direction: 'out', protocols: ['http2', 'http1', 'sse', 'grpc', 'tls13', 'tcp'] },
  ],
  configSchema: z
    .object({
      piiRedaction: z
        .boolean()
        .describe('Detect and mask/tokenize PII (SSN, PAN, emails, account numbers) before prompts leave the VPC'),
      promptInjectionFilter: z
        .boolean()
        .describe('Screen user inputs and retrieved RAG chunks for jailbreaks and indirect prompt injections'),
      outputSchemaCheck: z
        .boolean()
        .describe('Validate structured JSON outputs, citations, and toxicity/policy rules before returning to users')
        .meta({
          perfEffect: {
            true: {
              read: 1.35,
              write: 1.35,
              readAddMs: 15,
              writeAddMs: 15,
              why: 'runs lightweight classifier and schema/policy check on model outputs',
            },
          },
        }),
      mode: z
        .enum(['block', 'audit'])
        .describe('Block unsafe prompts/responses inline, or log only in audit mode'),
    })
    .meta(scalingHelp(managedHourly('AI guardrails proxy'))),
  defaults: {
    piiRedaction: true,
    promptInjectionFilter: true,
    outputSchemaCheck: true,
    mode: 'block',
  },
  instanceTypes: [{ id: 'managed', vCpu: 4, memGb: 8, netGbps: 10, costUsdPerHour: 0.08 }],
  perf: {
    serviceTimeMs: { read: 22, write: 25 },
    maxConcurrencyPerInstance: 2000,
    scaleCurve: 'linear',
    saturationBehavior: 'reject',
  },
  behaviors: ['loadBalancer', 'configPerf'],
  docs: {
    summary:
      'Inline input/output policy firewall that redacts PII, blocks prompt injections, and validates groundedness/schemas before prompts reach external LLMs or answers reach users.',
    howItWorks:
      'Acts like a WAF built for natural language. On ingress, deterministic regex/NER detectors mask or reversibly tokenize PII (e.g. PAN/SSN → `<ACCT_1>`) and fast classifier models score prompt-injection risk. On egress, output filters check for leaked secrets, hallucinated citations, toxicity, and JSON schema conformance — streaming safely with sliding-window checks.',
    tradeoffs: [
      'Adds ~20–45 ms per call and small classifier false positives, so heavy LLM-as-judge checks should run asynchronously while fast deterministic/small-model checks stay inline.',
      'A guardrail proxy reduces blast radius dramatically, but cannot replace least-privilege RBAC on retrieval and tools.',
    ],
    interviewTips: [
      'Explain defense-in-depth for regulated BFSI AI: deterministic PII tokenization before external LLM calls + RBAC-filtered RAG + least-privilege MCP tools + HITL on writes.',
      'Separate fast inline checks (regex PII redaction, small injection classifier ~20 ms) from slow async LLM-as-judge checks so streaming latency stays low.',
    ],
  },
  security: {
    defaultPorts: [443],
    threats: [
      'Services calling hosted LLM APIs directly and bypassing the guardrails proxy',
      'Guardrails left in audit-only mode in production',
    ],
    controls: [
      'Restrict outbound LLM egress via VPC firewall so only the Guardrails Proxy / LLM Gateway can reach external providers',
      'Log every blocked/redacted decision to immutable audit storage (without raw PII)',
    ],
  },
});

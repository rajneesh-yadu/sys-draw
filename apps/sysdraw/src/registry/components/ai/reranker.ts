import { z } from 'zod';
import { defineComponent } from '../../define';
import { GENERAL_PURPOSE_INSTANCES } from '../../presets';
import { scalingHelp } from '../../scaling-help';

export default defineComponent({
  id: 'ai.reranker',
  name: 'Cross-Encoder Reranker',
  category: 'ai',
  tags: ['ai', 'rag', 'reranker', 'retrieval', 'precision'],
  icon: 'list-filter',
  providerNames: {
    aws: 'Bedrock Rerank',
    gcp: 'Vertex AI Ranking API',
    azure: 'Azure AI Semantic Ranker',
  },
  ports: [
    { id: 'in', direction: 'in', protocols: ['http2', 'http1', 'grpc', 'tls13', 'tcp'] },
  ],
  configSchema: z
    .object({
      topKIn: z
        .number()
        .int()
        .min(5)
        .max(200)
        .describe('Candidate chunks fetched from retrieval to score jointly against the query'),
      topKOut: z
        .number()
        .int()
        .min(1)
        .max(30)
        .describe('Top highest-relevance chunks passed into the LLM prompt context'),
      modelSize: z
        .enum(['fast', 'accurate'])
        .describe('Cross-encoder depth: fast (~40 ms) vs accurate (~95 ms, higher top-5 precision)')
        .meta({
          perfEffect: {
            accurate: {
              read: 1.7,
              why: 'deeper cross-encoder layers score each (query, chunk) pair more thoroughly',
            },
          },
        }),
    })
    .meta(
      scalingHelp({
        replicas: 'Stateless reranker workers; latency scales linearly with topKIn candidates.',
      }),
    ),
  defaults: { topKIn: 40, topKOut: 6, modelSize: 'fast' },
  instanceTypes: [...GENERAL_PURPOSE_INSTANCES],
  perf: {
    serviceTimeMs: { read: 55, write: 55 },
    maxConcurrencyPerInstance: 120,
    scaleCurve: 'linear',
    saturationBehavior: 'queue',
  },
  behaviors: ['configPerf'],
  docs: {
    summary:
      'Second-stage cross-encoder model that scores each retrieved (query, chunk) pair together to push the most relevant passages into the top-5 LLM context.',
    howItWorks:
      'Bi-encoder embeddings compress query and document separately, losing fine-grained term interactions. A reranker takes the top 30–50 candidates from vector/hybrid search, runs cross-attention across each (query, passage) pair, and returns the top 5–8 chunks — dramatically boosting answer faithfulness while shrinking LLM input tokens.',
    tradeoffs: [
      'Adds ~40–80 ms to retrieval, but often saves 500+ ms and 60% input token cost on the downstream LLM by passing 5 crisp chunks instead of 25 noisy ones.',
      'Too slow to run over millions of documents directly — always place it after fast ANN vector or hybrid retrieval.',
    ],
    interviewTips: [
      'Describe the two-stage retrieval funnel clearly: fast recall stage (Hybrid BM25 + Vector top-50) → high-precision reranker (top-5) → grounded LLM generation.',
      'Point out the latency/cost win: paying ~50 ms in a reranker often saves 500+ ms and 60% input token cost on the downstream LLM by shrinking prompt context.',
    ],
  },
  security: {
    defaultPorts: [443, 8080],
    threats: ['Passage text containing prompt-injection payloads scored alongside user query'],
    controls: [
      'Filter chunks by user RBAC permissions BEFORE reranking so unauthorized snippets never leak',
      'Run reranker inside private VPC or via zero-retention managed endpoint',
    ],
  },
});

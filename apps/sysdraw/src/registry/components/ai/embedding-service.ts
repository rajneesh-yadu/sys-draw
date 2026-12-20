import { z } from 'zod';
import { defineComponent } from '../../define';
import { GENERAL_PURPOSE_INSTANCES } from '../../presets';
import { scalingHelp } from '../../scaling-help';

export default defineComponent({
  id: 'ai.embedding-service',
  name: 'Embedding Service',
  category: 'ai',
  tags: ['ai', 'embeddings', 'rag', 'vectors', 'stateless'],
  icon: 'binary',
  providerNames: {
    aws: 'Bedrock Titan Embeddings',
    gcp: 'Vertex AI Text Embeddings',
    azure: 'Azure OpenAI Embeddings',
  },
  ports: [
    { id: 'in', direction: 'in', protocols: ['http2', 'http1', 'grpc', 'tls13', 'tcp'] },
  ],
  configSchema: z
    .object({
      dimensions: z
        .enum(['384', '768', '1536', '3072'])
        .describe(
          'Vector dimensionality (larger vectors capture nuance but multiply vector DB RAM and search time)',
        )
        .meta({
          perfEffect: {
            '384': { read: 0.65, write: 0.65, why: 'compact encoder model runs faster per batch' },
            '3072': { read: 1.6, write: 1.6, why: 'larger embedding model needs more compute per chunk' },
          },
        }),
      batchSize: z
        .number()
        .int()
        .min(1)
        .max(256)
        .describe('Chunks embedded per batch during ingestion (1 for real-time query embedding)'),
    })
    .meta(
      scalingHelp({
        replicas: 'Stateless embedding workers; scale horizontally for bulk re-indexing or high QPS.',
      }),
    ),
  defaults: { dimensions: '1536', batchSize: 32 },
  instanceTypes: [...GENERAL_PURPOSE_INSTANCES],
  perf: {
    serviceTimeMs: { read: 25, write: 40 },
    maxConcurrencyPerInstance: 200,
    scaleCurve: 'linear',
    saturationBehavior: 'queue',
  },
  behaviors: ['configPerf'],
  docs: {
    summary:
      'Turns text chunks and user queries into dense numeric vectors (embeddings) so semantically similar meaning maps to nearby points in vector space.',
    howItWorks:
      'A single encoder forward pass maps a query or document chunk into a fixed-length float array (e.g. 1536 dimensions). Both offline ingestion and online query paths must use the exact same embedding model version; changing models requires re-embedding the entire corpus.',
    tradeoffs: [
      'Captures synonyms and paraphrases that keyword search misses, but struggles on exact IDs, error codes, and part numbers (pair with BM25 hybrid search).',
      'Higher dimensions (3072 vs 768) double to quadruple vector index RAM with modest recall gains — Matryoshka truncation or binary quantization helps control memory.',
    ],
    interviewTips: [
      'Always state that query and document embeddings must share the exact model version — plan dual-index blue/green re-indexing when upgrading embedding models.',
      'Separate online query embedding pods from bulk ingestion workers so a 10M-doc backfill never spikes live search latency.',
    ],
  },
  security: {
    defaultPorts: [443, 8080],
    threats: ['Sending raw PII to an external embedding API', 'Embedding inversion attacks on sensitive text'],
    controls: [
      'Use private VPC endpoints or self-hosted encoders for sensitive corpora',
      'Restrict access via service-to-service mTLS',
    ],
  },
});

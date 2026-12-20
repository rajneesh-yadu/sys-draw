import { z } from 'zod';
import { defineComponent } from '../../define';
import { GENERAL_PURPOSE_INSTANCES } from '../../presets';
import { scalingHelp } from '../../scaling-help';

export default defineComponent({
  id: 'ai.ingestion-pipeline',
  name: 'Document Ingestion & Chunking',
  category: 'ai',
  tags: ['ai', 'rag', 'ingestion', 'chunking', 'etl', 'async', 'pipeline'],
  icon: 'layers',
  providerNames: {
    aws: 'Bedrock Knowledge Bases / Step Functions',
    gcp: 'Dataflow / Vertex RAG Ingestion',
    azure: 'Azure AI Search Indexer',
  },
  ports: [
    { id: 'in', direction: 'in', protocols: ['http2', 'http1', 'kafka-wire', 'amqp', 'tls13', 'tcp'] },
    { id: 'out', direction: 'out', protocols: ['http2', 'http1', 'grpc', 'postgres-wire', 'tls13', 'tcp'] },
  ],
  configSchema: z
    .object({
      chunkSizeTokens: z
        .number()
        .int()
        .min(64)
        .max(4096)
        .describe('Target tokens per chunk (300–600 tokens balances semantic precision and surrounding context)'),
      chunkOverlap: z
        .number()
        .int()
        .min(0)
        .max(512)
        .describe('Token overlap between adjacent chunks so sentences/tables at boundaries stay intact'),
      strategy: z
        .enum(['recursive-semantic', 'fixed-token', 'parent-child'])
        .describe(
          'Chunking strategy: parent-child embeds small chunks for sharp matching but returns the larger parent section to the LLM',
        )
        .meta({
          perfEffect: {
            'parent-child': {
              write: 1.25,
              why: 'stores both child embeddings and parent section payloads',
            },
          },
        }),
      incrementalUpsert: z
        .boolean()
        .describe('Hash document sections so unchanged chunks are skipped and deleted docs are purged'),
    })
    .meta(
      scalingHelp({
        replicas: 'Stateless ingestion workers consuming upload events to parse PDFs/HTML, chunk, and index.',
        autoscale: 'Scale out on queue depth during bulk onboarding or embedding model migrations.',
      }),
    ),
  defaults: {
    chunkSizeTokens: 512,
    chunkOverlap: 64,
    strategy: 'recursive-semantic',
    incrementalUpsert: true,
  },
  instanceTypes: [...GENERAL_PURPOSE_INSTANCES],
  perf: {
    serviceTimeMs: { read: 30, write: 120 },
    maxConcurrencyPerInstance: 60,
    scaleCurve: 'linear',
    saturationBehavior: 'queue',
  },
  behaviors: ['configPerf'],
  docs: {
    summary:
      'Asynchronous pipeline that parses raw PDFs/Docs/HTML, splits content into semantic chunks with metadata & ACLs, embeds them, and upserts/deletes vectors cleanly.',
    howItWorks:
      'Never run document parsing and embedding inline on a user upload HTTP request. Instead, write raw files to Object Storage, emit a document event onto a queue/topic, and let ingestion workers extract text/tables, apply structure-aware chunking, attach source citations and RBAC tags, batch-call the Embedding Service, and upsert into Vector/Hybrid Search (routing corrupt files to a DLQ).',
    tradeoffs: [
      'Chunk size is a classic recall-vs-precision trade-off: tiny chunks match precisely but lose context; huge chunks dilute the embedding vector.',
      'Deletes and permission updates are the #1 hidden pain point — track doc_id → chunk_ids + content hashes so updates do not leave stale ghost chunks.',
    ],
    interviewTips: [
      'Mention parent-child chunking (small child chunks for retrieval, larger parent section for LLM synthesis) and idempotent doc-hash upserts with a DLQ for malformed PDFs.',
      'Highlight document deletion and ACL sync: stale revoked documents remaining in the vector index is one of the top enterprise RAG compliance bugs.',
    ],
  },
  security: {
    defaultPorts: [443, 8080],
    threats: [
      'Indirect prompt injection embedded inside uploaded PDFs/webpages',
      'Deleted or revoked source documents lingering as searchable ghost chunks',
    ],
    controls: [
      'Tag every chunk with source ACLs, effective dates, and content hashes; propagate deletes via tombstones',
      'Sanitize untrusted markup and isolate PDF/OCR parsers in unprivileged worker pods',
    ],
  },
});

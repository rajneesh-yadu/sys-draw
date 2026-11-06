import { z } from 'zod';
import { defineComponent } from '../../define';
import { MEMORY_OPTIMISED_INSTANCES } from '../../presets';
import { scalingHelp } from '../../scaling-help';

export default defineComponent({
  id: 'database.read-model',
  name: 'CQRS Read Model (projection)',
  category: 'database',
  tags: ['database', 'cqrs', 'projection', 'read-model', 'microservices', 'materialized-view'],
  icon: 'book-open',
  ports: [
    {
      id: 'in',
      direction: 'in',
      protocols: ['http1', 'http2', 'grpc', 'tcp', 'postgres-wire', 'resp', 'kafka-wire', 'amqp'],
    },
  ],
  configSchema: z
    .object({
      batchIntervalMs: z
        .number()
        .min(0)
        .max(600_000)
        .describe(
          'The projector applies updates in batches this often (0 = one by one as they arrive)',
        ),
      store: z
        .enum(['document', 'search', 'key-value', 'sql'])
        .describe(
          'Store the view lives in, chosen per query shape. Not simulated: explanation only',
        )
        .meta({ advanced: true }),
    })
    .meta(
      scalingHelp({
        replicas:
          'Nodes of the store holding the view. Queries spread over them; projection updates arrive asynchronously from the write side, so readers may see slightly old data.',
      }),
    ),
  defaults: { batchIntervalMs: 0, store: 'document' },
  instanceTypes: [...MEMORY_OPTIMISED_INSTANCES],
  perf: {
    serviceTimeMs: { read: 1, write: 2 },
    maxConcurrencyPerInstance: 300,
    scaleCurve: 'sublinear',
    saturationBehavior: 'queue',
  },
  behaviors: ['projection'],
  docs: {
    summary:
      'A read-optimised copy of the data, shaped for one screen or query and kept up to date from the write side’s events — the "Q" in CQRS.',
    howItWorks:
      'A projector consumes the change events (from the event store, the outbox or a broker) and updates a denormalised view: one document per order page, a search index, a counter. Queries read it directly — no joins, no aggregate replay. Writes into it are projection updates the writer never waits for; the simulation shows the projection lag a reader can see (batch interval / 2 + queueing + apply). Java: Axon @EventHandler projections, a Spring Kafka listener writing to MongoDB / Elasticsearch / Redis.',
    tradeoffs: [
      'Fast, simple queries that scale separately from writes, but the data is stale by the projection lag.',
      'Every view is another store to run, and to rebuild from scratch when its shape changes.',
      'Out-of-order or duplicate events must not corrupt it: track the last applied version per entity.',
    ],
    interviewTips: [
      'Say how you rebuild a view: replay from the beginning into a new copy, then switch.',
      'Give the lag a number and say which screens can tolerate it.',
      'Make projections idempotent (upsert by id and version).',
    ],
  },
  security: {
    defaultPorts: [27017, 9200, 6379, 5432],
    threats: [
      'Views copying sensitive fields that the query never needs',
      'Stale permission data in a view',
    ],
    controls: [
      'Project only the fields the screen shows',
      'Check permissions against the source of truth',
    ],
  },
});

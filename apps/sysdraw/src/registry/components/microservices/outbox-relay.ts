import { z } from 'zod';
import { defineComponent } from '../../define';
import { GENERAL_PURPOSE_INSTANCES } from '../../presets';
import { scalingHelp } from '../../scaling-help';

export default defineComponent({
  id: 'microservices.outbox-relay',
  name: 'Transactional Outbox Relay',
  category: 'microservices',
  tags: ['microservices', 'outbox', 'cdc', 'events', 'consistency'],
  icon: 'send',
  ports: [
    { id: 'outbox', direction: 'in', protocols: ['postgres-wire', 'mysql-wire', 'tcp'] },
    { id: 'broker', direction: 'out', protocols: ['kafka-wire', 'amqp', 'http1', 'http2'] },
  ],
  configSchema: z
    .object({
      mode: z
        .enum(['polling', 'log-tailing'])
        .describe(
          'polling = query the outbox table every interval; log-tailing = read the database change log (CDC, Debezium)',
        ),
      pollIntervalMs: z
        .number()
        .int()
        .min(1)
        .max(60_000)
        .describe('Polling only: time between outbox queries (events wait half of it on average)'),
      batchSize: z
        .number()
        .int()
        .min(1)
        .max(10_000)
        .describe('Polling only: outbox rows read and published per query'),
    })
    .meta(
      scalingHelp({
        replicas:
          'Relay workers. Connect it from the service’s database (the one with the outbox table) and to the broker. Callers never wait for it; more workers add publish capacity, but a polling relay needs row locking (SKIP LOCKED) or one active worker to keep order.',
      }),
    ),
  defaults: { mode: 'polling', pollIntervalMs: 100, batchSize: 100 },
  instanceTypes: [...GENERAL_PURPOSE_INSTANCES],
  perf: {
    serviceTimeMs: { read: 1, write: 1 },
    maxConcurrencyPerInstance: 50,
    scaleCurve: 'sublinear',
    saturationBehavior: 'queue',
  },
  behaviors: ['outboxRelay'],
  docs: {
    summary:
      'Publishes events reliably: the service writes its data and an outbox row in the same database transaction, and a relay later sends the outbox rows to the broker.',
    howItWorks:
      'Writing to the database and then publishing to Kafka is a dual write: a crash in between loses the event, and publishing first can announce a change that never committed. With an outbox both rows commit atomically; the relay reads committed outbox rows (by polling, or by tailing the change log) and publishes them, marking them sent. The simulation keeps the relay off the request path and shows the delivery delay. Java: Debezium outbox event router, Spring Modulith event publication registry, Eventuate Tram.',
    tradeoffs: [
      'No lost or phantom events, at the cost of an extra table, a relay to run and a delay before the event appears.',
      'Delivery is at-least-once (the relay can publish and crash before marking the row), so consumers must deduplicate.',
      'Polling adds query load and latency; log tailing is faster but needs CDC access to the database log.',
    ],
    interviewTips: [
      'Name the dual-write problem explicitly and why a broker transaction cannot cover the database.',
      'Keep per-aggregate order by publishing with the aggregate id as the partition key.',
      'Clean up sent outbox rows (or partition the table) so it does not grow forever.',
    ],
  },
  security: {
    defaultPorts: [5432],
    threats: [
      'Relay credentials with broad read access to the service database',
      'Event payloads leaking personal data to every subscriber',
    ],
    controls: [
      'Database role limited to the outbox table (or replication slot)',
      'Publish minimal event payloads; encrypt sensitive fields',
    ],
  },
});

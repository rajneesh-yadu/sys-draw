import { z } from 'zod';
import { defineComponent } from '../../define';
import { GENERAL_PURPOSE_INSTANCES } from '../../presets';
import { scalingHelp } from '../../scaling-help';

export default defineComponent({
  id: 'database.event-store',
  name: 'Event Store (event sourcing)',
  category: 'database',
  tags: ['database', 'event-sourcing', 'append-only', 'microservices', 'cqrs'],
  icon: 'scroll-text',
  ports: [
    { id: 'in', direction: 'in', protocols: ['http1', 'http2', 'grpc', 'tcp', 'postgres-wire'] },
    { id: 'subscriptions', direction: 'out', protocols: ['grpc', 'http2', 'kafka-wire', 'tcp'] },
  ],
  configSchema: z
    .object({
      eventsPerAggregate: z
        .number()
        .int()
        .min(1)
        .max(1_000_000)
        .describe('Typical number of events in one aggregate’s history (e.g. one order’s changes)'),
      snapshotEvery: z
        .number()
        .int()
        .min(0)
        .max(100_000)
        .describe(
          'Store a snapshot every N events so loads replay only the events after it (0 = no snapshots)',
        ),
      storageGb: z
        .number()
        .min(1)
        .max(1_000_000)
        .describe('Disk for the event log (it only grows)')
        .meta({ scaling: 'storageGb', advanced: true }),
    })
    .meta(
      scalingHelp({
        replicas:
          'Cluster nodes holding copies of the log (one leader takes appends). More nodes survive failures and add read capacity, not append capacity.',
      }),
    ),
  defaults: { eventsPerAggregate: 50, snapshotEvery: 0, storageGb: 200 },
  instanceTypes: [...GENERAL_PURPOSE_INSTANCES],
  perf: {
    serviceTimeMs: { read: 1, write: 1.5 },
    maxConcurrencyPerInstance: 200,
    scaleCurve: 'single-writer',
    saturationBehavior: 'queue',
  },
  behaviors: ['eventStore'],
  docs: {
    summary:
      'Stores every change as an immutable event and rebuilds current state by replaying them, so you keep the full history and can derive new views from it.',
    howItWorks:
      'Instead of updating an order row, you append OrderPlaced, ItemAdded, OrderPaid to the order’s stream with an expected version (optimistic concurrency). To load the order you replay its events — cheap for 20 events, slow for 20 000, so you snapshot periodically. Subscribers (projections, other services) read the log in order to build read models. The simulation charges reads S_r + events replayed × 0.05 ms. Java: EventStoreDB Java client, Axon Server, or an events table in PostgreSQL with Spring.',
    tradeoffs: [
      'Full audit trail, time travel and new read models from old data, at the cost of a harder mental model and eventual consistency for reads.',
      'Event schemas live forever: you need versioning and upcasting of old events.',
      'Deleting personal data (GDPR) from an immutable log needs crypto-shredding or separate stores.',
    ],
    interviewTips: [
      'Pair it with CQRS: queries go to projections, never to replays of the log.',
      'Explain snapshots and why aggregates should stay small.',
      'Mention optimistic concurrency on the expected stream version to stop lost updates.',
    ],
  },
  security: {
    defaultPorts: [2113],
    threats: [
      'Personal data kept forever in immutable events',
      'Any service able to append to any stream',
    ],
    controls: ['Crypto-shredding (per-subject keys)', 'Per-stream write permissions'],
  },
});

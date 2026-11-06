import { z } from 'zod';
import { defineComponent } from '../../define';
import { managedPerRequest, scalingHelp } from '../../scaling-help';

export default defineComponent({
  id: 'microservices.saga-choreography',
  name: 'Saga Choreography (event chain)',
  category: 'microservices',
  tags: ['microservices', 'saga', 'choreography', 'events', 'async', 'managed'],
  icon: 'route',
  providerNames: { aws: 'EventBridge', gcp: 'Eventarc', azure: 'Event Grid' },
  ports: [
    { id: 'publish', direction: 'in', protocols: ['http1', 'http2', 'amqp', 'kafka-wire'] },
    { id: 'subscribers', direction: 'out', protocols: ['http1', 'http2', 'amqp', 'kafka-wire'] },
  ],
  configSchema: z
    .object({
      stepFailureRate: z
        .number()
        .min(0)
        .max(1)
        .describe(
          'Share of reactions that fail for a business reason and publish a compensating event. Participants = the services this node delivers to, in connection order',
        ),
      deliveryDelayMs: z
        .number()
        .min(0)
        .max(60_000)
        .describe(
          'Typical time from publish to a subscriber receiving the event (broker delivery)',
        ),
      ordering: z
        .enum(['none', 'per-saga'])
        .describe('per-saga = events of one saga are delivered in order (partition by saga id)')
        .meta({ advanced: true }),
    })
    .meta(
      scalingHelp(
        managedPerRequest(
          'event bus',
          'Participants are the services connected after it, with their own replicas.',
        ),
      ),
    ),
  defaults: { stepFailureRate: 0.01, deliveryDelayMs: 50, ordering: 'per-saga' },
  instanceTypes: [{ id: 'managed', vCpu: 2, memGb: 4, netGbps: 10, costUsdPerHour: 0 }],
  perf: {
    serviceTimeMs: { read: 3, write: 3 },
    maxConcurrencyPerInstance: 3000,
    scaleCurve: 'linear',
    saturationBehavior: 'queue',
  },
  behaviors: ['sagaChoreography'],
  docs: {
    summary:
      'A saga with no coordinator: each service reacts to the previous service’s event and publishes its own, and failures publish compensating events.',
    howItWorks:
      'OrderPlaced → Inventory reserves and publishes StockReserved → Payments charges and publishes PaymentTaken → Shipping books. If Payments fails it publishes PaymentFailed and Inventory releases the stock. The caller only waits for the first publish; the chain completes eventually. The simulation runs the connected services one after another off the caller’s path and mixes in the compensation paths. Java: Spring Cloud Stream or Spring Kafka listeners, Axon event handlers; correlate with a saga id header.',
    tradeoffs: [
      'Loose coupling and no central service, but the flow is implicit: nobody owns or can show the whole saga.',
      'Easy for 2–3 steps; with more, cyclic event dependencies and "who compensates what" get hard to reason about.',
      'At-least-once delivery means every reaction must be idempotent.',
    ],
    interviewTips: [
      'Mention correlation ids and distributed tracing to follow one saga across services.',
      'Pair each event publish with the local write through a transactional outbox, or events get lost.',
      'Switch to an orchestrator when the flow has branches, timeouts or many steps.',
    ],
  },
  security: {
    defaultPorts: [443],
    threats: [
      'Any service able to publish events that trigger other services’ actions',
      'Forged compensation events (e.g. fake PaymentFailed releasing stock)',
    ],
    controls: [
      'Per-topic publish/subscribe permissions',
      'Signed or schema-validated events; consumers verify the source',
    ],
  },
});

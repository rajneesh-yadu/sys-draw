/**
 * M04 microservice problem: a payments service that publishes payment events reliably with a
 * transactional outbox. The API writes the payment and its outbox row in one Postgres
 * transaction; a log-tailing relay (CDC) publishes committed rows to Kafka; the ledger and the
 * webhook sender consume them idempotently, each with a dead-letter queue. Charges go to the card
 * network adapter with a timeout inside the caller's budget, one retry and an idempotency key.
 */
import { defineProblem } from '../../define';
import { broken, company, design, scenario, STACK, TB } from '../kit';

const K8S = { podCpuRequest: 0.5, podMemoryGb: 1, concurrencyPerPod: 8 };
const autoscale = (min: number, max: number) => ({ min, max, targetUtil: 0.6, warmupSec: 60 });

const reference = design()
  .group('use1', 'region', 'US East', { regionId: 'us-east' })
  .group('vpc', 'vpc', 'Payments VPC', { parent: 'use1' })
  .group('dmz', 'subnet', 'DMZ (public entry)', { parent: 'vpc', zone: 'dmz' })
  .group('svc', 'cluster', 'Kubernetes cluster (services)', { parent: 'vpc', zone: 'private' })
  .group('data', 'subnet', 'Data subnet (PCI)', { parent: 'vpc', zone: 'data' })

  .node('client', 'client.app', 'Merchants (API & checkout)', [0, 2], { type: 'browser' })
  .node('gw', 'network.api-gateway', 'API gateway', [1, 2], {
    type: 'managed',
    group: 'dmz',
    config: { authMode: 'jwt', rateLimitRps: 20_000, burst: 40_000, timeoutMs: 8_000 },
  })
  .node('api', 'compute.kubernetes', 'Payments API', [2, 2], {
    type: 'medium',
    replicas: 3,
    group: 'svc',
    autoscale: autoscale(2, 8),
    config: K8S,
  })
  .node('psp', 'compute.kubernetes', 'Card network adapter (PSP)', [3, 3], {
    type: 'small',
    replicas: 2,
    group: 'svc',
    autoscale: autoscale(2, 6),
    config: K8S,
  })
  .node('idem', 'cache.redis', 'Idempotency keys (Redis)', [2, 0], {
    type: 'mem-medium',
    group: 'data',
    config: {
      replicasPerShard: 1,
      keyCount: 20_000_000,
      avgItemBytes: 300,
      ttlSec: 86_400,
      persistence: 'aof-everysec',
    },
  })
  .node('paydb', 'database.postgres', 'Payments DB (payments + outbox table)', [3, 1], {
    type: 'large',
    group: 'data',
    config: {
      readReplicas: 2,
      replication: 'sync',
      highAvailability: true,
      tableRows: 1_000_000_000,
    },
  })
  .node('relay', 'microservices.outbox-relay', 'Outbox relay (CDC, log tailing)', [4, 1], {
    type: 'small',
    replicas: 2,
    group: 'svc',
    config: { mode: 'log-tailing' },
  })
  .node('stream', 'messaging.stream', 'Payment events (Kafka)', [5, 1], {
    type: 'medium',
    replicas: 3,
    group: 'svc',
    config: { partitions: 24 },
  })
  .node('ledger', 'compute.kubernetes', 'Ledger service', [6, 0], {
    type: 'small',
    replicas: 2,
    group: 'svc',
    autoscale: autoscale(2, 6),
    config: K8S,
  })
  .node('ledgerdb', 'database.postgres', 'Ledger DB (double entry)', [7, 0], {
    type: 'large',
    group: 'data',
    config: { replication: 'sync', highAvailability: true, tableRows: 2_000_000_000 },
  })
  .node('webhooks', 'compute.kubernetes', 'Webhook sender', [6, 2], {
    type: 'small',
    replicas: 2,
    group: 'svc',
    autoscale: autoscale(2, 6),
    config: K8S,
  })
  .node('attempts', 'database.kv-store', 'Webhook attempts (key-value)', [7, 2], {
    type: 'managed',
    group: 'data',
  })
  .node('secrets', 'security.secrets-manager', 'Secrets manager', [2, 4], {
    type: 'managed',
    group: 'svc',
  })
  .node('dlq', 'messaging.dead-letter-queue', 'Payment events DLQ', [7, 1], {
    type: 'managed',
    group: 'svc',
  })

  .edge('client', 'gw', STACK.https)
  .edge('gw', 'api', STACK.svc, { config: { timeoutMs: 5_000 } })
  .edge('api', 'idem', STACK.redis, { config: { timeoutMs: 50 } })
  .edge('api', 'psp', STACK.svc, {
    config: {
      timeoutMs: 2_000,
      retries: 1,
      backoff: 'exp',
      idempotencyKey: true,
      breakerErrorThreshold: 0.5,
    },
  })
  .edge('api', 'secrets', STACK.internal, { async: true })
  .edge('api', 'paydb', STACK.postgres, { config: { timeoutMs: 1_000, poolSize: 20 } })
  .edge('paydb', 'relay', STACK.postgres, { async: true })
  .edge('relay', 'stream', STACK.kafka)
  // At-least-once delivery: consumers deduplicate by event id (M03 idempotent redelivery).
  .edge('stream', 'ledger', STACK.internal, { async: true, config: { idempotencyKey: true } })
  .edge('stream', 'webhooks', STACK.internal, { async: true, config: { idempotencyKey: true } })
  .edge('ledger', 'ledgerdb', STACK.postgres, { config: { timeoutMs: 1_000 } })
  .edge('webhooks', 'attempts', STACK.internal, { config: { timeoutMs: 200 } })
  .edge('ledger', 'dlq', STACK.amqp, { async: true })
  .edge('webhooks', 'dlq', STACK.amqp, { async: true })
  .build();

export default defineProblem({
  id: 'problem.payments-outbox',
  title: 'Payments with a transactional outbox',
  level: 4,
  tags: [
    'microservices',
    'outbox',
    'cdc',
    'idempotency',
    'exactly-once',
    'payments',
    'event-driven',
    company('adyen'),
    company('square'),
  ],
  requirements: {
    functional: [
      'Merchants create a payment (charged through the card network adapter) and read its status.',
      'Every payment state change becomes a PaymentSucceeded / PaymentFailed event for the ledger and for merchant webhooks.',
      'The ledger records every money movement as double-entry rows; webhooks are retried until the merchant acknowledges them.',
      'An event is published if and only if the payment change committed: no lost events, no events for rolled-back payments.',
    ],
    nonFunctional: [
      'Peak ≈ 6,000 requests/s (1,200 payments/s); create payment p99 < 300 ms and status p99 < 150 ms from the merchant (US East).',
      'Never charge twice: idempotency keys from the merchant and on every retried call to the card network.',
      'Timeouts shrink downstream: the card network call (2 s × 2 attempts) fits inside the API’s 5 s budget.',
      'Consumers are idempotent (at-least-once delivery) and park poison messages in a dead-letter queue; availability ≥ 99.95 %.',
    ],
  },
  scale: { dau: 5_000_000, readWriteRatio: 3, dataSizeBytes: 20 * TB },
  scenario: scenario({
    usersByRegion: { 'north-america': 300_000 },
    peakMultiplier: 2,
    payloadBytes: { req: 1_500, res: 2_000 },
    flows: [
      {
        key: 'pay',
        name: 'Create payment (commit + outbox → Kafka → ledger)',
        share: 0.2,
        rpsPerUser: 0.01,
        op: 'write',
        // Charge first (the adapter), then record the key and commit payment + outbox row.
        path: [
          'client',
          'gw',
          'api',
          'psp',
          'idem',
          'paydb',
          'relay',
          'stream',
          'ledger',
          'ledgerdb',
        ],
      },
      {
        key: 'status',
        name: 'Payment status',
        share: 0.6,
        rpsPerUser: 0.01,
        op: 'read',
        path: ['client', 'gw', 'api', 'paydb'],
      },
      {
        key: 'webhook',
        name: 'Payment event → merchant webhook',
        share: 0.2,
        rpsPerUser: 0.01,
        op: 'write',
        path: ['webhooks', 'attempts'],
      },
    ],
  }),
  hints: [
    'The trap is the dual write: commit the payment, then publish to Kafka. A crash in between loses the event; publishing first announces a payment that may roll back.',
    'Transactional outbox: in the same transaction as the payment row, insert an outbox row (event type, payload, aggregate id). Nothing else is published by the request.',
    'A relay publishes committed outbox rows: poll the table (simple, adds delay and load) or tail the database change log with CDC (Debezium) for low delay. It is off the request path.',
    'The relay can publish and crash before marking the row sent, so delivery is at-least-once: the ledger and webhook sender deduplicate by event id (or a unique constraint).',
    'Charging is a write you will retry: send the idempotency key to the card network and keep its timeout × attempts inside your own timeout. Add a circuit breaker so an outage fails fast.',
    'Give each consumer a dead-letter queue: a webhook URL that always fails or a malformed event must not block the partition.',
  ],
  referenceSolutions: [reference],
  rubric: [
    { slo: { metric: 'p99', op: 'lt', value: 300, flowId: 'flow_pay' }, weight: 3 },
    { slo: { metric: 'p99', op: 'lt', value: 150, flowId: 'flow_status' }, weight: 2 },
    { slo: { metric: 'availability', op: 'gte', value: 0.9995 }, weight: 2 },
    { ruleId: 'rule.non-idempotent-retried-writes', weight: 3 },
    { ruleId: 'rule.missing-timeouts', weight: 2 },
    { ruleId: 'rule.no-dlq-on-consumer', weight: 2 },
    { ruleId: 'rule.shared-database', weight: 1 },
    { ruleId: 'rule.no-idempotency-payments', weight: 1 },
    { ruleId: 'rule.db-internet-reachable', weight: 2 },
    { ruleId: 'rule.plaintext-edge', weight: 1 },
  ],
  debugVariants: [
    {
      id: 'psp-retry-without-key',
      title: 'Card retries charge customers twice',
      graph: broken(reference, (g) => {
        const e = g.edge('api', 'psp');
        e.config = { ...e.config };
        delete e.config.idempotencyKey;
      }),
      expectedFix:
        'The Payments API retries the card network call after a timeout, but no longer sends an idempotency key: if the first charge went through and only the answer was lost, the customer is charged again. Send the idempotency key on Payments API → Card network adapter.',
      fixedWhenRulesPass: ['rule.non-idempotent-retried-writes'],
    },
    {
      id: 'psp-timeout-longer-than-api',
      title: 'Payments keep charging after the merchant gave up',
      graph: broken(reference, (g) => {
        const e = g.edge('api', 'psp');
        e.config = { ...e.config, timeoutMs: 10_000 };
      }),
      expectedFix:
        'The card network call may take 10 s × 2 attempts, but the gateway only waits 5 s for the Payments API: the API keeps charging after the merchant got a timeout and retried. Bring the adapter timeout back to 2 s so both attempts fit in the budget.',
      fixedWhenRulesPass: ['rule.missing-timeouts'],
    },
  ],
  docs: {
    summary:
      'Design payments that publish events reliably: idempotent charges, a transactional outbox with a CDC relay to Kafka, idempotent ledger and webhook consumers with dead-letter queues, and timeouts that fit the caller’s budget.',
  },
});

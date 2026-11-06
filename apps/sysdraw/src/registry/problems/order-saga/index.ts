/**
 * M04 microservice problem: an e-commerce order flow across four services, kept consistent with
 * an orchestrated saga (reserve stock → charge payment → book shipping; compensate in reverse).
 * Each service owns its database; the saga calls steps with timeouts, bounded retries and
 * idempotency keys; order events go to a stream whose consumer has a dead-letter queue.
 *
 * Flow paths: everything after the saga node in a path becomes a saga step (engine
 * sagaOrchestrator), so the "Place order" path ends with the three step services; their own
 * databases are loaded by the read flows. The notification consumer is its own flow (starting at
 * the stream), like the S24 sample.
 */
import { defineProblem } from '../../define';
import { broken, company, design, GB, scenario, STACK } from '../kit';

/** Saga → step call: short timeout, 2 retries with backoff, idempotency key, circuit breaker. */
const STEP = {
  timeoutMs: 500,
  retries: 2,
  backoff: 'exp',
  idempotencyKey: true,
  breakerErrorThreshold: 0.5,
} as const;

const reference = design()
  .group('use1', 'region', 'US East', { regionId: 'us-east' })
  .group('vpc', 'vpc', 'Shop VPC', { parent: 'use1' })
  .group('dmz', 'subnet', 'DMZ (public entry)', { parent: 'vpc', zone: 'dmz' })
  .group('svc', 'subnet', 'Private subnet (services)', { parent: 'vpc', zone: 'private' })
  .group('data', 'subnet', 'Data subnet (one database per service)', {
    parent: 'vpc',
    zone: 'data',
  })

  .node('client', 'client.app', 'Shoppers (web & app)', [0, 2], { type: 'browser' })
  .node('gw', 'network.api-gateway', 'API gateway', [1, 2], {
    type: 'managed',
    group: 'dmz',
    config: { authMode: 'jwt', rateLimitRps: 20_000, burst: 40_000, timeoutMs: 5_000 },
  })
  .node('orders', 'compute.kubernetes', 'Orders service', [2, 2], {
    type: 'medium',
    replicas: 3,
    group: 'svc',
    autoscale: { min: 2, max: 8, targetUtil: 0.6, warmupSec: 60 },
    config: { podCpuRequest: 0.5, podMemoryGb: 1, concurrencyPerPod: 8 },
  })
  .node('saga', 'microservices.saga-orchestrator', 'Place-order saga (orchestrator)', [3, 2], {
    type: 'managed',
    group: 'svc',
    config: { stepFailureRate: 0.02, durableState: true, stepTimeoutMs: 1_500 },
  })
  .node('inventory', 'compute.kubernetes', 'Inventory service', [4, 1], {
    type: 'medium',
    replicas: 2,
    group: 'svc',
    autoscale: { min: 2, max: 6, targetUtil: 0.6, warmupSec: 60 },
    config: { podCpuRequest: 0.5, podMemoryGb: 1, concurrencyPerPod: 8 },
  })
  .node('payments', 'compute.kubernetes', 'Payments service', [4, 2], {
    type: 'medium',
    replicas: 2,
    group: 'svc',
    autoscale: { min: 2, max: 6, targetUtil: 0.6, warmupSec: 60 },
    config: { podCpuRequest: 0.5, podMemoryGb: 1, concurrencyPerPod: 8 },
  })
  .node('shipping', 'compute.kubernetes', 'Shipping service', [4, 3], {
    type: 'small',
    replicas: 2,
    group: 'svc',
    autoscale: { min: 2, max: 6, targetUtil: 0.6, warmupSec: 60 },
    config: { podCpuRequest: 0.5, podMemoryGb: 1, concurrencyPerPod: 8 },
  })
  .node('ordersdb', 'database.postgres', 'Orders DB', [2, 0], {
    type: 'large',
    group: 'data',
    config: { readReplicas: 2, highAvailability: true, tableRows: 200_000_000 },
  })
  .node('invdb', 'database.postgres', 'Inventory DB', [5, 0], {
    type: 'medium',
    group: 'data',
    config: { readReplicas: 1, highAvailability: true, tableRows: 5_000_000 },
  })
  .node('paydb', 'database.postgres', 'Payments DB', [5, 1], {
    type: 'medium',
    group: 'data',
    config: { highAvailability: true, tableRows: 200_000_000 },
  })
  .node('shipdb', 'database.postgres', 'Shipping DB', [5, 3], {
    type: 'medium',
    group: 'data',
    config: { highAvailability: true, tableRows: 100_000_000 },
  })
  .node('cache', 'cache.redis', 'Order status cache (Redis)', [3, 0], {
    type: 'mem-medium',
    group: 'data',
    config: { replicasPerShard: 1, keyCount: 2_000_000, avgItemBytes: 1_000, ttlSec: 60 },
  })
  .node('secrets', 'security.secrets-manager', 'Secrets manager', [1, 0], {
    type: 'managed',
    group: 'svc',
  })
  .node('events', 'messaging.stream', 'Order events (Kafka)', [3, 4], {
    type: 'medium',
    replicas: 3,
    group: 'svc',
    config: { partitions: 12 },
  })
  .node('notifier', 'compute.kubernetes', 'Notification worker', [4, 4], {
    type: 'small',
    replicas: 2,
    group: 'svc',
    autoscale: { min: 2, max: 4, targetUtil: 0.6, warmupSec: 60 },
    config: { podCpuRequest: 0.5, podMemoryGb: 1, concurrencyPerPod: 8 },
  })
  .node('dlq', 'messaging.dead-letter-queue', 'Notifications DLQ', [5, 4], {
    type: 'managed',
    group: 'svc',
  })

  .edge('client', 'gw', STACK.https)
  .edge('gw', 'orders', STACK.svc, { config: { timeoutMs: 3_000 } })
  .edge('gw', 'inventory', STACK.svc, { config: { timeoutMs: 1_000 } })
  .edge('gw', 'shipping', STACK.svc, { config: { timeoutMs: 1_000 } })
  .edge('orders', 'cache', STACK.redis, { config: { timeoutMs: 50 } })
  .edge('orders', 'secrets', STACK.internal, { async: true })
  .edge('orders', 'ordersdb', STACK.postgres, { config: { timeoutMs: 1_000, poolSize: 20 } })
  .edge('orders', 'saga', STACK.svc, { config: { timeoutMs: 2_000 } })
  .edge('saga', 'inventory', STACK.svc, { config: STEP })
  .edge('saga', 'payments', STACK.svc, { config: STEP })
  .edge('saga', 'shipping', STACK.svc, { config: STEP })
  .edge('saga', 'events', STACK.kafka, { async: true })
  .edge('inventory', 'invdb', STACK.postgres, { config: { timeoutMs: 500 } })
  .edge('payments', 'paydb', STACK.postgres, { config: { timeoutMs: 500 } })
  .edge('shipping', 'shipdb', STACK.postgres, { config: { timeoutMs: 500 } })
  .edge('events', 'notifier', STACK.internal, { async: true })
  .edge('notifier', 'dlq', STACK.amqp, { async: true })
  .build();

export default defineProblem({
  id: 'problem.order-saga',
  title: 'E-commerce order flow (saga)',
  level: 4,
  tags: [
    'microservices',
    'saga',
    'orchestration',
    'compensation',
    'consistency',
    'idempotency',
    'database-per-service',
    company('amazon'),
    company('shopify'),
  ],
  requirements: {
    functional: [
      'Shoppers place an order: reserve stock, charge the payment and book shipping — in three different services, each with its own database.',
      'If any step fails (out of stock, card declined, no courier), undo the completed steps: release the stock, refund the charge. The order ends as confirmed or cancelled, never half done.',
      'Shoppers check the order status, product stock and shipment tracking.',
      'Every confirmed or cancelled order emits an event that sends the confirmation e-mail.',
    ],
    nonFunctional: [
      'Peak ≈ 8,000 requests/s (800 orders/s); place order p99 < 300 ms and reads p99 < 150 ms from the shopper (US East).',
      'No distributed transaction (2PC): each service commits locally; consistency comes from the saga and its compensations.',
      'Retries must never charge twice or reserve stock twice (idempotency keys on every step).',
      'A slow or failing service must not take the others down: timeouts that shrink downstream, bounded retries, a circuit breaker per step; availability ≥ 99.9 %.',
    ],
  },
  scale: { dau: 4_000_000, readWriteRatio: 9, dataSizeBytes: 500 * GB },
  scenario: scenario({
    usersByRegion: { 'north-america': 400_000 },
    peakMultiplier: 2,
    payloadBytes: { req: 1_000, res: 3_000 },
    flows: [
      {
        key: 'place',
        name: 'Place order (saga: stock → payment → shipping)',
        share: 0.1,
        rpsPerUser: 0.01,
        op: 'write',
        path: ['client', 'gw', 'orders', 'ordersdb', 'saga', 'inventory', 'payments', 'shipping'],
      },
      {
        key: 'status',
        name: 'Order status (cache-aside)',
        share: 0.6,
        rpsPerUser: 0.01,
        op: 'read',
        path: ['client', 'gw', 'orders', { key: 'cache', cacheable: true }, 'ordersdb'],
      },
      {
        key: 'stock',
        name: 'Check stock',
        share: 0.1,
        rpsPerUser: 0.01,
        op: 'read',
        path: ['client', 'gw', 'inventory', 'invdb'],
      },
      {
        key: 'track',
        name: 'Track shipment',
        share: 0.1,
        rpsPerUser: 0.01,
        op: 'read',
        path: ['client', 'gw', 'shipping', 'shipdb'],
      },
      {
        key: 'notify',
        name: 'Order event → confirmation e-mail',
        share: 0.1,
        rpsPerUser: 0.01,
        op: 'write',
        path: ['events', 'notifier'],
      },
    ],
  }),
  hints: [
    'Start with ownership: each service (orders, inventory, payments, shipping) has its own database and nobody else touches it. That rules out one ACID transaction across them.',
    'Why not two-phase commit: it holds locks across services while a coordinator waits, the coordinator is a single point of failure, and most stores and brokers do not support XA.',
    'Use a saga: a sequence of local transactions. An orchestrator calls reserve stock → charge → book shipping; if step k fails it calls the compensations of steps k−1..1 in reverse (refund, release stock). Persist the saga state after each step so a crash resumes.',
    'Every step and compensation must be idempotent (the orchestrator retries after timeouts): send the saga id as the idempotency key, and make the receiver return the stored result for repeats.',
    'Budget timeouts: the gateway waits 3 s, the orders service gives the saga 2 s, each step attempt gets 0.5 s (3 attempts = 1.5 s). Add a circuit breaker per step so a dead payments service fails fast.',
    'Emit OrderConfirmed / OrderCancelled events for side effects (e-mail, analytics) instead of more synchronous calls; give the consumer a dead-letter queue for messages it cannot process.',
  ],
  referenceSolutions: [reference],
  rubric: [
    { slo: { metric: 'p99', op: 'lt', value: 300, flowId: 'flow_place' }, weight: 3 },
    { slo: { metric: 'p99', op: 'lt', value: 150, flowId: 'flow_status' }, weight: 2 },
    { slo: { metric: 'availability', op: 'gte', value: 0.999 }, weight: 2 },
    { ruleId: 'rule.non-idempotent-retried-writes', weight: 2 },
    { ruleId: 'rule.cyclic-service-dependencies', weight: 2 },
    { ruleId: 'rule.shared-database', weight: 2 },
    { ruleId: 'rule.missing-timeouts', weight: 1 },
    { ruleId: 'rule.distributed-monolith', weight: 1 },
    { ruleId: 'rule.no-dlq-on-consumer', weight: 1 },
    { ruleId: 'rule.db-internet-reachable', weight: 1 },
    { ruleId: 'rule.plaintext-edge', weight: 1 },
  ],
  debugVariants: [
    {
      id: 'payment-retries-without-key',
      title: 'Some customers are charged twice',
      graph: broken(reference, (g) => {
        const e = g.edge('saga', 'payments');
        e.config = { ...e.config };
        delete e.config.idempotencyKey;
      }),
      expectedFix:
        'The saga retries the payment step (2 retries after a 500 ms timeout) but no longer sends an idempotency key, so a charge that succeeded after the timeout is charged again. Turn the idempotency key back on for Saga → Payments service.',
      fixedWhenRulesPass: ['rule.non-idempotent-retried-writes'],
    },
    {
      id: 'payments-calls-orders-back',
      title: 'Orders and payments can only be deployed together',
      graph: broken(reference, (g) => {
        // Payments reads the order total from the Orders service instead of its own data.
        g.edge('payments', 'paydb').target = 'node_orders';
        g.edge('payments', 'paydb').protocolStack = [...STACK.svc];
      }),
      expectedFix:
        'The Payments service now calls the Orders service synchronously to read the order total, while Orders calls Payments through the saga: a dependency cycle. Pass the amount in the saga’s charge request and keep payments data in the Payments DB (connect Payments service → Payments DB again).',
      fixedWhenRulesPass: ['rule.cyclic-service-dependencies'],
    },
  ],
  docs: {
    summary:
      'Design an order flow across inventory, payments and shipping services that stays consistent without 2PC: an orchestrated saga with compensations, idempotent steps, shrinking timeouts and events for side effects.',
  },
});

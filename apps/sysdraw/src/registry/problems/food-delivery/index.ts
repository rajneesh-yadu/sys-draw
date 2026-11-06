/**
 * M04 microservice problem: a food-delivery order flow (DoorDash / Uber Eats / Swiggy). The order
 * path stays short and synchronous (orders → pricing quote → commit → publish); everything that
 * can happen after the customer gets "order placed" — courier dispatch, restaurant notification —
 * reacts to the order event, and each consumer has a dead-letter queue. Courier locations live in
 * a Redis GEO index owned by the tracking service.
 *
 * Consumer flows start at the consumer (S24 convention): the stream's lag model already lets every
 * connected consumer read every event.
 */
import { defineProblem } from '../../define';
import { broken, company, design, GB, scenario, STACK } from '../kit';

const K8S = { podCpuRequest: 0.5, podMemoryGb: 1, concurrencyPerPod: 8 };
const autoscale = (min: number, max: number) => ({ min, max, targetUtil: 0.6, warmupSec: 60 });

const reference = design()
  .group('use1', 'region', 'US East', { regionId: 'us-east' })
  .group('vpc', 'vpc', 'Delivery VPC', { parent: 'use1' })
  .group('dmz', 'subnet', 'DMZ (public entry)', { parent: 'vpc', zone: 'dmz' })
  .group('svc', 'cluster', 'Kubernetes cluster (services)', { parent: 'vpc', zone: 'private' })
  .group('data', 'subnet', 'Data subnet', { parent: 'vpc', zone: 'data' })

  .node('client', 'client.app', 'Customers & couriers (apps)', [0, 2], { type: 'mobile-device' })
  .node('gw', 'network.api-gateway', 'API gateway', [1, 2], {
    type: 'managed',
    group: 'dmz',
    config: { authMode: 'jwt', rateLimitRps: 60_000, burst: 120_000, timeoutMs: 5_000 },
  })
  .node('catalog', 'compute.kubernetes', 'Catalog service (restaurants & menus)', [2, 0], {
    type: 'medium',
    replicas: 3,
    group: 'svc',
    autoscale: autoscale(2, 8),
    config: K8S,
  })
  .node('orders', 'compute.kubernetes', 'Orders service', [2, 2], {
    type: 'medium',
    replicas: 2,
    group: 'svc',
    autoscale: autoscale(2, 6),
    config: K8S,
  })
  .node('pricing', 'compute.kubernetes', 'Pricing service (fees & promos)', [3, 1], {
    type: 'small',
    replicas: 2,
    group: 'svc',
    autoscale: autoscale(2, 6),
    config: K8S,
  })
  .node('tracking', 'compute.kubernetes', 'Tracking service (courier locations)', [2, 4], {
    type: 'medium',
    replicas: 3,
    group: 'svc',
    autoscale: autoscale(2, 8),
    config: K8S,
  })
  .node('dispatch', 'compute.kubernetes', 'Dispatch service (assign courier)', [5, 2], {
    type: 'small',
    replicas: 2,
    group: 'svc',
    autoscale: autoscale(2, 6),
    config: K8S,
  })
  .node('restnotify', 'compute.kubernetes', 'Restaurant notifier (tablet push)', [5, 3], {
    type: 'small',
    replicas: 2,
    group: 'svc',
    autoscale: autoscale(2, 6),
    config: K8S,
  })
  .node('menucache', 'cache.redis', 'Menu cache (Redis)', [3, 0], {
    type: 'mem-medium',
    group: 'data',
    config: { replicasPerShard: 1, keyCount: 500_000, avgItemBytes: 20_000, ttlSec: 300 },
  })
  .node('catalogdb', 'database.postgres', 'Catalog DB', [4, 0], {
    type: 'medium',
    group: 'data',
    config: { readReplicas: 1, highAvailability: true, tableRows: 50_000_000 },
  })
  .node('ordersdb', 'database.postgres', 'Orders DB', [3, 2], {
    type: 'large',
    group: 'data',
    config: { readReplicas: 1, highAvailability: true, tableRows: 500_000_000 },
  })
  .node('couriers', 'cache.redis', 'Courier locations (Redis GEO)', [3, 4], {
    type: 'mem-medium',
    group: 'data',
    config: { replicasPerShard: 1, keyCount: 1_000_000, avgItemBytes: 200, ttlSec: 120 },
  })
  .node('events', 'messaging.stream', 'Order events (Kafka)', [4, 2], {
    type: 'medium',
    replicas: 3,
    group: 'svc',
    config: { partitions: 24 },
  })
  .node('secrets', 'security.secrets-manager', 'Secrets manager', [1, 4], {
    type: 'managed',
    group: 'svc',
  })
  .node('dlq', 'messaging.dead-letter-queue', 'Order events DLQ', [6, 2], {
    type: 'managed',
    group: 'svc',
  })

  .edge('client', 'gw', STACK.https)
  .edge('gw', 'catalog', STACK.svc, { config: { timeoutMs: 2_000 } })
  .edge('gw', 'orders', STACK.svc, { config: { timeoutMs: 3_000 } })
  .edge('gw', 'tracking', STACK.svc, { config: { timeoutMs: 1_000 } })
  .edge('catalog', 'menucache', STACK.redis, { config: { timeoutMs: 50 } })
  .edge('catalog', 'catalogdb', STACK.postgres, { config: { timeoutMs: 500 } })
  .edge('orders', 'pricing', STACK.svc, {
    config: { timeoutMs: 300, retries: 1, backoff: 'exp', breakerErrorThreshold: 0.5 },
  })
  .edge('orders', 'ordersdb', STACK.postgres, { config: { timeoutMs: 1_000, poolSize: 20 } })
  .edge('orders', 'secrets', STACK.internal, { async: true })
  .edge('orders', 'events', STACK.kafka, { config: { timeoutMs: 500 } })
  .edge('events', 'dispatch', STACK.internal, { async: true })
  .edge('events', 'restnotify', STACK.internal, { async: true })
  .edge('dispatch', 'couriers', STACK.redis, { config: { timeoutMs: 50 } })
  .edge('tracking', 'couriers', STACK.redis, { config: { timeoutMs: 50 } })
  .edge('dispatch', 'dlq', STACK.amqp, { async: true })
  .edge('restnotify', 'dlq', STACK.amqp, { async: true })
  .build();

export default defineProblem({
  id: 'problem.food-delivery',
  title: 'Food delivery order flow',
  level: 4,
  tags: [
    'microservices',
    'event-driven',
    'async',
    'geo',
    'dead-letter-queue',
    'coupling',
    company('doordash'),
    company('uber'),
    company('swiggy'),
  ],
  requirements: {
    functional: [
      'Customers browse restaurants and menus, and place an order with a price quote (delivery fee, promotions).',
      'A placed order is assigned a nearby courier and pushed to the restaurant’s tablet.',
      'Couriers send their location every few seconds; customers watch the courier on a map.',
      'Orders that cannot be dispatched or delivered to the restaurant are kept for investigation and retried, never silently lost.',
    ],
    nonFunctional: [
      'Peak ≈ 20,000 requests/s: half menu browsing, 6,000 courier location updates/s, 1,000 orders/s.',
      'Place order p99 < 250 ms and menus p99 < 150 ms from the customer (US East); dispatch may take seconds and must not slow down placing the order.',
      'A slow dispatch or restaurant system must not stop customers from ordering (no long synchronous chains).',
      'Each service owns its data; services scale independently on Kubernetes; availability ≥ 99.9 %.',
    ],
  },
  scale: { dau: 10_000_000, readWriteRatio: 2, dataSizeBytes: 2_000 * GB },
  scenario: scenario({
    usersByRegion: { 'north-america': 1_000_000 },
    peakMultiplier: 2,
    payloadBytes: { req: 600, res: 4_000 },
    flows: [
      {
        key: 'browse',
        name: 'Browse menus (cache-aside)',
        share: 0.5,
        rpsPerUser: 0.01,
        op: 'read',
        path: ['client', 'gw', 'catalog', { key: 'menucache', cacheable: true }, 'catalogdb'],
      },
      {
        key: 'place',
        name: 'Place order (quote → commit → publish)',
        share: 0.05,
        rpsPerUser: 0.01,
        op: 'write',
        path: [
          'client',
          'gw',
          'orders',
          { key: 'pricing', op: 'read' },
          'ordersdb',
          'events',
          'restnotify',
        ],
      },
      {
        key: 'dispatch',
        name: 'Order event → assign courier',
        share: 0.05,
        rpsPerUser: 0.01,
        op: 'write',
        path: ['dispatch', 'couriers'],
      },
      {
        key: 'location',
        name: 'Courier location update',
        share: 0.3,
        rpsPerUser: 0.01,
        op: 'write',
        path: ['client', 'gw', 'tracking', 'couriers'],
      },
      {
        key: 'track',
        name: 'Watch the courier',
        share: 0.1,
        rpsPerUser: 0.01,
        op: 'read',
        path: ['client', 'gw', 'tracking', 'couriers'],
      },
    ],
  }),
  hints: [
    'Split by what changes together and scales differently: catalog (read-heavy, cacheable), orders (writes, consistency), pricing, dispatch (geo matching), tracking (write-heavy location stream).',
    'Keep the order path short: quote the price, commit the order in the Orders DB and publish OrderPlaced. Answer the customer then — dispatch and the restaurant tablet react to the event asynchronously.',
    'A synchronous chain orders → pricing → dispatch → restaurant means every service must be up and fast for anyone to order; availability multiplies (0.999⁴ ≈ 99.6 %).',
    'Courier locations are hot, small and short-lived: keep them in an in-memory GEO index (Redis GEOADD / GEOSEARCH) with a TTL, not in the orders database.',
    'Consumers will meet messages they cannot process (a restaurant that left the platform, bad data). Retry with backoff, then move them to a dead-letter queue with the error, alarm on its depth and redrive after fixing.',
    'Publishing after the DB commit is a dual write; to make it safe use a transactional outbox (see the payments-with-outbox problem).',
  ],
  referenceSolutions: [reference],
  rubric: [
    { slo: { metric: 'p99', op: 'lt', value: 250, flowId: 'flow_place' }, weight: 3 },
    { slo: { metric: 'p99', op: 'lt', value: 150, flowId: 'flow_browse' }, weight: 2 },
    { slo: { metric: 'availability', op: 'gte', value: 0.999 }, weight: 2 },
    { ruleId: 'rule.distributed-monolith', weight: 2 },
    { ruleId: 'rule.no-dlq-on-consumer', weight: 2 },
    { ruleId: 'rule.chatty-services', weight: 1 },
    { ruleId: 'rule.shared-database', weight: 1 },
    { ruleId: 'rule.cyclic-service-dependencies', weight: 1 },
    { ruleId: 'rule.db-internet-reachable', weight: 1 },
    { ruleId: 'rule.plaintext-edge', weight: 1 },
  ],
  debugVariants: [
    {
      id: 'sync-dispatch-chain',
      title: 'Customers cannot order when the restaurant tablets are slow',
      graph: broken(reference, (g) => {
        // Pricing asks dispatch for an ETA, dispatch asks the restaurant for prep time — synchronously.
        const toDispatch = g.edge('events', 'dispatch');
        toDispatch.source = 'node_pricing';
        toDispatch.sync = true;
        toDispatch.protocolStack = [...STACK.svc];
        toDispatch.config = { timeoutMs: 250 };
        const toRestaurant = g.edge('events', 'restnotify');
        toRestaurant.source = 'node_dispatch';
        toRestaurant.sync = true;
        toRestaurant.protocolStack = [...STACK.svc];
        toRestaurant.config = { timeoutMs: 200 };
      }),
      expectedFix:
        'The order now waits for a synchronous chain Orders → Pricing → Dispatch → Restaurant notifier, so all four must be up and fast for anyone to order. Dispatch and the restaurant only need to react to OrderPlaced: connect them from the Order events stream again (async).',
      fixedWhenRulesPass: ['rule.distributed-monolith'],
    },
    {
      id: 'failures-to-plain-queue',
      title: 'Some orders never reach a courier',
      graph: broken(reference, (g) => {
        const q = g.node('dlq');
        q.defId = 'messaging.queue';
        q.label = 'Failed orders (plain queue)';
        q.config = {};
      }),
      expectedFix:
        'Failed order events are pushed to an ordinary queue that nothing reads and that drops messages after its retention: there is no dead-letter queue to park, alarm on and redrive them. Make it a dead-letter queue again.',
      fixedWhenRulesPass: ['rule.no-dlq-on-consumer'],
    },
  ],
  docs: {
    summary:
      'Design a food-delivery order flow: a short synchronous order path, dispatch and restaurant notification driven by order events, a Redis GEO index for couriers and dead-letter queues for failures.',
  },
});

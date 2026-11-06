/**
 * M04 microservice problem: migrating a monolithic shop to services with the strangler fig
 * pattern. A strangler facade behind the API gateway sends the migrated catalog routes to the
 * new Catalog service and everything else to the monolith. The new service owns its own database,
 * kept in sync from the legacy database by change data capture (log-tailing relay → Kafka → sync
 * consumer with a dead-letter queue) until the monolith stops writing catalog data.
 *
 * The strangler behavior splits traffic by `migratedShare` only for inferred flows; this preset
 * uses explicit paths, so the flow shares are the routing split (40 % of requests migrated).
 */
import { defineProblem } from '../../define';
import { broken, company, design, GB, scenario, STACK } from '../kit';

const K8S = { podCpuRequest: 0.5, podMemoryGb: 1, concurrencyPerPod: 8 };
const autoscale = (min: number, max: number) => ({ min, max, targetUtil: 0.6, warmupSec: 60 });

const reference = design()
  .group('use1', 'region', 'US East', { regionId: 'us-east' })
  .group('vpc', 'vpc', 'Shop VPC', { parent: 'use1' })
  .group('dmz', 'subnet', 'DMZ (public entry)', { parent: 'vpc', zone: 'dmz' })
  .group('legacy', 'subnet', 'Legacy VMs', { parent: 'vpc', zone: 'private' })
  .group('svc', 'cluster', 'Kubernetes cluster (new services)', { parent: 'vpc', zone: 'private' })
  .group('data', 'subnet', 'Data subnet', { parent: 'vpc', zone: 'data' })

  .node('client', 'client.app', 'Shoppers (web & app)', [0, 2], { type: 'browser' })
  .node('gw', 'network.api-gateway', 'API gateway (TLS, rate limits)', [1, 2], {
    type: 'managed',
    group: 'dmz',
    config: { authMode: 'jwt', rateLimitRps: 30_000, burst: 60_000, timeoutMs: 5_000 },
  })
  .node('facade', 'microservices.strangler-facade', 'Strangler facade (routes)', [2, 2], {
    type: 'medium',
    replicas: 2,
    group: 'dmz',
    config: { migratedShare: 0.4, legacyLabel: 'Monolith' },
  })
  .node('monolith', 'compute.app-server', 'Monolith (legacy shop)', [3, 3], {
    type: 'large',
    replicas: 4,
    group: 'legacy',
    autoscale: { min: 3, max: 8, targetUtil: 0.6, warmupSec: 120 },
    config: { runtime: 'java' },
  })
  .node('legacycache', 'cache.redis', 'Legacy session & cart cache (Redis)', [3, 4], {
    type: 'mem-medium',
    group: 'data',
    config: { replicasPerShard: 1, keyCount: 3_000_000, avgItemBytes: 2_000, ttlSec: 1_800 },
  })
  .node('secrets', 'security.secrets-manager', 'Secrets manager', [2, 4], {
    type: 'managed',
    group: 'legacy',
  })
  .node('legacydb', 'database.postgres', 'Legacy DB', [4, 4], {
    type: 'xlarge',
    group: 'data',
    config: { readReplicas: 2, highAvailability: true, tableRows: 300_000_000 },
  })
  .node('catalog', 'compute.kubernetes', 'Catalog service (new)', [3, 1], {
    type: 'medium',
    replicas: 3,
    group: 'svc',
    autoscale: autoscale(2, 8),
    config: K8S,
  })
  .node('catalogcache', 'cache.redis', 'Catalog cache (Redis)', [4, 0], {
    type: 'mem-medium',
    group: 'data',
    config: { replicasPerShard: 1, keyCount: 2_000_000, avgItemBytes: 5_000, ttlSec: 600 },
  })
  .node('catalogdb', 'database.postgres', 'Catalog DB (new, owned by Catalog)', [5, 1], {
    type: 'medium',
    group: 'data',
    config: { readReplicas: 1, highAvailability: true, tableRows: 20_000_000 },
  })
  .node('relay', 'microservices.outbox-relay', 'CDC relay (Debezium)', [5, 4], {
    type: 'small',
    replicas: 2,
    group: 'svc',
    config: { mode: 'log-tailing' },
  })
  .node('stream', 'messaging.stream', 'Legacy changes (Kafka)', [6, 3], {
    type: 'medium',
    replicas: 3,
    group: 'svc',
    config: { partitions: 12 },
  })
  .node('sync', 'compute.kubernetes', 'Catalog sync consumer', [6, 2], {
    type: 'small',
    replicas: 2,
    group: 'svc',
    autoscale: autoscale(2, 4),
    config: K8S,
  })
  .node('dlq', 'messaging.dead-letter-queue', 'Sync DLQ', [7, 2], { type: 'managed', group: 'svc' })

  .edge('client', 'gw', STACK.https)
  .edge('gw', 'facade', STACK.internal, { config: { timeoutMs: 5_000 } })
  .edge('facade', 'monolith', STACK.internal, { config: { timeoutMs: 3_000 } })
  .edge('facade', 'catalog', STACK.svc, { config: { timeoutMs: 1_000 } })
  .edge('monolith', 'legacycache', STACK.redis, { config: { timeoutMs: 50 } })
  .edge('monolith', 'secrets', STACK.internal, { async: true })
  .edge('monolith', 'legacydb', STACK.postgres, { config: { timeoutMs: 2_000, poolSize: 20 } })
  .edge('catalog', 'catalogcache', STACK.redis, { config: { timeoutMs: 50 } })
  .edge('catalog', 'catalogdb', STACK.postgres, { config: { timeoutMs: 500 } })
  .edge('legacydb', 'relay', STACK.postgres, { async: true })
  .edge('relay', 'stream', STACK.kafka)
  .edge('stream', 'sync', STACK.internal, { async: true })
  .edge('sync', 'catalogdb', STACK.postgres, { config: { timeoutMs: 1_000 } })
  .edge('sync', 'dlq', STACK.amqp, { async: true })
  .build();

export default defineProblem({
  id: 'problem.monolith-strangler',
  title: 'Migrating a monolith (strangler fig)',
  level: 3,
  tags: [
    'microservices',
    'migration',
    'strangler',
    'cdc',
    'data-ownership',
    'database-per-service',
    company('amazon'),
    company('netflix'),
  ],
  requirements: {
    functional: [
      'Move the product catalog (browse, search, product pages) out of a monolithic shop into a new service, without a big-bang rewrite or downtime.',
      'Route each migrated URL to the new service and everything else (cart, checkout, accounts) to the monolith; a route can be switched back instantly.',
      'The new Catalog service owns its own database; catalog changes still made in the monolith reach it within seconds.',
      'Shoppers must not notice which system served them.',
    ],
    nonFunctional: [
      'Peak ≈ 10,000 requests/s; 40 % of requests are already migrated catalog routes.',
      'Catalog pages p99 < 150 ms and legacy pages p99 < 200 ms (US East); the facade adds < 5 ms.',
      'The new service must not read or write the legacy database directly (no shared database).',
      'A slow monolith must not hang the facade: every route has a timeout; availability ≥ 99.9 %.',
    ],
  },
  scale: { dau: 3_000_000, readWriteRatio: 6, dataSizeBytes: 800 * GB },
  scenario: scenario({
    usersByRegion: { 'north-america': 500_000 },
    peakMultiplier: 2,
    payloadBytes: { req: 800, res: 20_000 },
    flows: [
      {
        key: 'catalog',
        name: 'Catalog pages (migrated)',
        share: 0.4,
        rpsPerUser: 0.01,
        op: 'read',
        path: [
          'client',
          'gw',
          'facade',
          'catalog',
          { key: 'catalogcache', cacheable: true },
          'catalogdb',
        ],
      },
      {
        key: 'legacy',
        name: 'Cart & account pages (legacy)',
        share: 0.45,
        rpsPerUser: 0.01,
        op: 'read',
        path: [
          'client',
          'gw',
          'facade',
          'monolith',
          { key: 'legacycache', cacheable: true },
          'legacydb',
        ],
      },
      {
        key: 'checkout',
        name: 'Checkout & admin edits (legacy) → CDC → Catalog DB',
        share: 0.15,
        rpsPerUser: 0.01,
        op: 'write',
        path: [
          'client',
          'gw',
          'facade',
          'monolith',
          'legacydb',
          'relay',
          'stream',
          'sync',
          'catalogdb',
        ],
      },
    ],
  }),
  hints: [
    'Do not rewrite everything at once. Put a routing layer (the strangler facade: an API gateway, NGINX or Spring Cloud Gateway) in front of the monolith first, with every route still going to the monolith.',
    'Pick a first slice with few dependencies and lots of reads — the catalog — build it as a new service and switch its routes over one by one. Keep the switch reversible.',
    'Data is the hard part. The new service gets its own database; while the monolith still writes catalog data, stream its changes with CDC (Debezium on the legacy DB → Kafka → a sync consumer).',
    'Resist the shortcut of letting the new service query the legacy database: that couples it to the old schema and the migration never finishes.',
    'Give the facade a timeout per route so a struggling monolith fails fast, and compare answers with shadow traffic before switching a route.',
    'When the monolith no longer writes catalog data, reverse the sync (or drop it) and delete the old code and tables.',
  ],
  referenceSolutions: [reference],
  rubric: [
    { slo: { metric: 'p99', op: 'lt', value: 150, flowId: 'flow_catalog' }, weight: 3 },
    { slo: { metric: 'p99', op: 'lt', value: 200, flowId: 'flow_legacy' }, weight: 2 },
    { slo: { metric: 'availability', op: 'gte', value: 0.999 }, weight: 2 },
    { ruleId: 'rule.shared-database', weight: 3 },
    { ruleId: 'rule.missing-timeouts', weight: 2 },
    { ruleId: 'rule.no-dlq-on-consumer', weight: 1 },
    { ruleId: 'rule.cyclic-service-dependencies', weight: 1 },
    { ruleId: 'rule.db-internet-reachable', weight: 1 },
    { ruleId: 'rule.plaintext-edge', weight: 1 },
  ],
  debugVariants: [
    {
      id: 'catalog-on-legacy-db',
      title: 'Every legacy schema change breaks the new catalog',
      graph: broken(reference, (g) => {
        g.edge('catalog', 'catalogdb').target = 'node_legacydb';
      }),
      expectedFix:
        'The new Catalog service reads the legacy database directly, so the monolith and the new service share one schema and the migration can never finish. Connect the Catalog service to its own Catalog DB (fed by CDC) again.',
      fixedWhenRulesPass: ['rule.shared-database'],
    },
    {
      id: 'facade-without-timeout',
      title: 'A slow monolith hangs the whole site',
      graph: broken(reference, (g) => {
        const e = g.edge('facade', 'monolith');
        e.config = { ...e.config };
        delete e.config.timeoutMs;
      }),
      expectedFix:
        'The facade → monolith route has no timeout: when the monolith stalls, the facade’s connections fill up waiting and the migrated catalog routes stop too. Give the route a timeout again (3 s).',
      fixedWhenRulesPass: ['rule.missing-timeouts'],
    },
  ],
  docs: {
    summary:
      'Plan a monolith-to-microservices migration with the strangler fig pattern: a routing facade, a first service with its own database, CDC to keep data in sync, and no shared database.',
  },
});

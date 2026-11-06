import { z } from 'zod';
import { defineComponent } from '../../define';
import { GENERAL_PURPOSE_INSTANCES } from '../../presets';
import { scalingHelp } from '../../scaling-help';

export default defineComponent({
  id: 'microservices.service-registry',
  name: 'Service Registry / Discovery',
  category: 'microservices',
  tags: ['microservices', 'discovery', 'registry', 'control-plane'],
  icon: 'compass',
  ports: [{ id: 'lookups', direction: 'in', protocols: ['http1', 'http2', 'grpc', 'dns'] }],
  configSchema: z
    .object({
      clientCacheHitRate: z
        .number()
        .min(0)
        .max(1)
        .describe(
          'Share of lookups callers answer from their local cache; only the rest reach the registry',
        ),
      clientCacheTtlSec: z
        .number()
        .int()
        .min(0)
        .max(3600)
        .describe('How long callers keep a cached endpoint list'),
      heartbeatSec: z
        .number()
        .int()
        .min(1)
        .max(300)
        .describe('How often each instance renews its registration'),
      missedHeartbeats: z
        .number()
        .int()
        .min(1)
        .max(10)
        .describe('Missed heartbeats before the registry evicts an instance')
        .meta({ advanced: true }),
      discovery: z
        .enum(['client-side', 'server-side'])
        .describe(
          'client-side = callers pick an instance themselves; server-side = a load balancer or DNS does it. Not simulated: explanation only',
        )
        .meta({ advanced: true }),
    })
    .meta(
      scalingHelp({
        replicas:
          'Registry cluster nodes (peers or a Raft group). More nodes add lookup capacity and survive node failures; run 3 across zones.',
      }),
    ),
  defaults: {
    clientCacheHitRate: 0.99,
    clientCacheTtlSec: 30,
    heartbeatSec: 30,
    missedHeartbeats: 3,
    discovery: 'client-side',
  },
  instanceTypes: [...GENERAL_PURPOSE_INSTANCES],
  perf: {
    serviceTimeMs: { read: 1, write: 3 },
    maxConcurrencyPerInstance: 500,
    scaleCurve: 'sublinear',
    saturationBehavior: 'reject',
  },
  behaviors: ['discovery'],
  docs: {
    summary:
      'Keeps the live list of instances of every service, so callers find a healthy instance by name instead of a hard-coded address.',
    howItWorks:
      'Each instance registers on start and sends heartbeats; the registry evicts it after a few missed heartbeats. Callers ask for "payments" and get the current instances, usually cached for a few seconds, then pick one (client-side load balancing) — or a load balancer/DNS does it for them (server-side). Connect callers to it; only their cache misses reach it. On Kubernetes, Services plus DNS do this for you. Java: Spring Cloud Netflix Eureka, Spring Cloud Consul, Spring Cloud LoadBalancer on the client; AWS Cloud Map, GCP Service Directory.',
    tradeoffs: [
      'Instances come and go without config changes, but the registry becomes critical infrastructure — callers need cached endpoints if it is down.',
      'Eviction is not instant: for heartbeat × misses + cache TTL callers can be sent to a dead instance, so retries must try another one.',
      'AP registries (Eureka) favour availability with stale data; CP ones (Consul, ZooKeeper) favour consistency and can refuse writes in a partition.',
    ],
    interviewTips: [
      'Mention health checks vs heartbeats, and how fast a dead instance disappears.',
      'Say what happens when the registry is unreachable: keep the last known list (fail static).',
      'On Kubernetes you rarely need a separate registry; on VMs or across clusters you do.',
    ],
  },
  security: {
    defaultPorts: [8761, 8500],
    threats: [
      'A rogue process registering as a real service and receiving its traffic',
      'Registry API open to the whole network',
    ],
    controls: [
      'Authenticated registration (ACL tokens, mTLS)',
      'Restrict the registry to the service network',
    ],
  },
});

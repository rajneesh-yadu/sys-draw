import { z } from 'zod';
import { defineComponent } from '../../define';
import { GENERAL_PURPOSE_INSTANCES } from '../../presets';
import { scalingHelp } from '../../scaling-help';

export default defineComponent({
  id: 'microservices.bff',
  name: 'Backend for Frontend (BFF)',
  category: 'microservices',
  tags: ['microservices', 'bff', 'aggregation', 'api', 'stateless', 'service'],
  icon: 'layout-panel-top',
  ports: [
    { id: 'client', direction: 'in', protocols: ['http1', 'http2', 'http3', 'websocket'] },
    { id: 'backends', direction: 'out', protocols: ['http1', 'http2', 'grpc'] },
  ],
  configSchema: z
    .object({
      client: z
        .enum(['web', 'mobile', 'partner'])
        .describe(
          'Which client this BFF serves (one BFF per client type). Not simulated: explanation only',
        ),
      responseShaping: z
        .enum(['passthrough', 'aggregate', 'graphql'])
        .describe(
          'How much work it does on responses: aggregate = merge and trim; graphql = resolve a query',
        )
        .meta({
          perfEffect: {
            aggregate: { read: 1.3, write: 1.3, why: 'merges and trims several backend responses' },
            graphql: {
              read: 1.6,
              write: 1.6,
              why: 'parses the query and runs a resolver per field',
            },
          },
        }),
    })
    .meta(
      scalingHelp({
        replicas:
          'Interchangeable stateless copies behind a load balancer; each request fans out to the backends from whichever copy receives it.',
        autoscale: 'Adds or removes BFF copies to hold the target utilisation.',
      }),
    ),
  defaults: { client: 'mobile', responseShaping: 'aggregate' },
  instanceTypes: [...GENERAL_PURPOSE_INSTANCES],
  perf: {
    serviceTimeMs: { read: 4, write: 5 },
    maxConcurrencyPerInstance: 400,
    scaleCurve: 'linear',
    saturationBehavior: 'queue',
  },
  behaviors: ['configPerf', 'bff'],
  docs: {
    summary:
      'A thin API layer per client type that calls the backend services a screen needs and returns one response shaped for that client.',
    howItWorks:
      'A mobile home screen may need profile, orders and recommendations. Calling three services from the phone costs three slow mobile round trips and over-fetches; the BFF makes those calls inside the data centre and returns exactly what the screen shows. The simulation runs its backend calls one after another (latencies add) and explains the round trips saved; a BFF calling them in parallel waits only for the slowest. Java: Spring Boot with WebClient (parallel calls), Spring Cloud Gateway, Netflix DGS for GraphQL.',
    tradeoffs: [
      'Fewer client round trips and client-specific payloads, but one more service per client type to build and run.',
      'Business logic creeps into BFFs and gets duplicated between web and mobile — keep them thin.',
      'Its latency is the slowest (parallel) or the sum (sequential) of the backends: set per-call timeouts and partial responses.',
    ],
    interviewTips: [
      'Contrast with a single API gateway: a gateway does cross-cutting concerns, a BFF does per-client composition.',
      'Call backends in parallel and degrade gracefully when an optional one is slow.',
      'GraphQL is a common way to let one BFF serve several clients.',
    ],
  },
  security: {
    defaultPorts: [443],
    threats: [
      'Exposing internal service fields to clients',
      'Token passed through to backends without audience checks',
    ],
    controls: ['Explicit response DTOs per client', 'Token exchange or per-backend audiences'],
  },
});

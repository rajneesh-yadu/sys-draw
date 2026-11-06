import { z } from 'zod';
import { defineComponent } from '../../define';
import { GENERAL_PURPOSE_INSTANCES } from '../../presets';
import { scalingHelp } from '../../scaling-help';

export default defineComponent({
  id: 'microservices.strangler-facade',
  name: 'Strangler Facade',
  category: 'microservices',
  tags: ['microservices', 'migration', 'strangler', 'routing', 'proxy'],
  icon: 'git-merge',
  ports: [
    { id: 'in', direction: 'in', protocols: ['http1', 'http2'] },
    { id: 'out', direction: 'out', protocols: ['http1', 'http2', 'grpc'] },
  ],
  configSchema: z
    .object({
      migratedShare: z
        .number()
        .min(0)
        .max(1)
        .describe(
          'Share of requests (by route) already moved to the new services; the rest still go to the legacy system',
        ),
      legacyLabel: z
        .string()
        .describe(
          'The connected node whose label contains this text is the legacy system (default "Monolith"; if none matches, the first connection)',
        ),
      shadowTraffic: z
        .boolean()
        .describe(
          'Also send migrated requests to the legacy system to compare answers. Not simulated: explanation only',
        )
        .meta({ advanced: true }),
    })
    .meta(
      scalingHelp({
        replicas:
          'Interchangeable proxy copies behind a load balancer; routing rules are config, so every copy routes the same way.',
      }),
    ),
  defaults: { migratedShare: 0.2, legacyLabel: 'Monolith', shadowTraffic: false },
  instanceTypes: [...GENERAL_PURPOSE_INSTANCES],
  perf: {
    serviceTimeMs: { read: 0.5, write: 0.5 },
    maxConcurrencyPerInstance: 2000,
    scaleCurve: 'linear',
    saturationBehavior: 'reject',
  },
  behaviors: ['strangler'],
  docs: {
    summary:
      'A routing layer in front of a legacy system that sends migrated routes to new services and everything else to the old system, so a migration happens one route at a time.',
    howItWorks:
      'Like a strangler fig growing around a tree, new services take over features one by one while the monolith keeps serving the rest. All traffic enters through the facade; its routing table decides which routes are migrated. Increase the migrated share as routes move; when it reaches 100% the legacy system can be switched off. The simulation splits traffic between the legacy node and the new services by that share. Java: Spring Cloud Gateway or Zuul routes; often an existing API gateway or NGINX.',
    tradeoffs: [
      'Low-risk, reversible migration with value delivered early, but you run two systems (and maybe sync their data) for a long time.',
      'Shared database between old and new code is the hard part: plan data ownership per route.',
      'The facade is one more hop and a single point of failure unless replicated.',
    ],
    interviewTips: [
      'Start with an edge route that has few dependencies; avoid big-bang rewrites.',
      'Use shadow traffic or dark launches to compare the new service with the legacy answer.',
      'Explain how data moves: change data capture from the legacy DB, or the new service owns new data only.',
    ],
  },
  security: {
    defaultPorts: [443],
    threats: [
      'Inconsistent authorisation between legacy and new routes',
      'Routes accidentally exposed while moving',
    ],
    controls: ['Authenticate at the facade for every route', 'Route allow-list with tests'],
  },
});

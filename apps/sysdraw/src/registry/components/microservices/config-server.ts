import { z } from 'zod';
import { defineComponent } from '../../define';
import { GENERAL_PURPOSE_INSTANCES } from '../../presets';
import { scalingHelp } from '../../scaling-help';

export default defineComponent({
  id: 'microservices.config-server',
  name: 'Config Server',
  category: 'microservices',
  tags: ['microservices', 'config', 'control-plane'],
  icon: 'settings',
  ports: [{ id: 'reads', direction: 'in', protocols: ['http1', 'http2', 'grpc'] }],
  configSchema: z
    .object({
      clientCacheHitRate: z
        .number()
        .min(0)
        .max(1)
        .describe(
          'Share of requests served from the service’s local config copy; only the rest read remotely',
        ),
      refreshIntervalSec: z
        .number()
        .int()
        .min(1)
        .max(86_400)
        .describe('How often services re-read their config (when not pushed)'),
      pushUpdates: z
        .boolean()
        .describe(
          'Push changes to services (bus or watch) instead of waiting for the next refresh',
        ),
      backend: z
        .enum(['git', 'vault', 'database'])
        .describe('Where the config is stored. Not simulated: explanation only')
        .meta({ advanced: true }),
    })
    .meta(
      scalingHelp({
        replicas:
          'Stateless copies serving config from the shared backend. Services read at startup and on refresh, so 2 copies are usually plenty.',
      }),
    ),
  defaults: {
    clientCacheHitRate: 0.999,
    refreshIntervalSec: 60,
    pushUpdates: false,
    backend: 'git',
  },
  instanceTypes: [...GENERAL_PURPOSE_INSTANCES],
  perf: {
    serviceTimeMs: { read: 5, write: 20 },
    maxConcurrencyPerInstance: 200,
    scaleCurve: 'linear',
    saturationBehavior: 'reject',
  },
  behaviors: ['configServer'],
  docs: {
    summary:
      'One place for every service’s settings and feature flags, per environment, so changing a value does not need a rebuild or redeploy.',
    howItWorks:
      'Services fetch their configuration at startup and refresh it periodically or when notified, and keep a local copy, so the config server is almost never on the request path. The simulation sends only the uncached share of requests to it and explains how long a change takes to reach every instance. Java: Spring Cloud Config (Git/Vault backend) with Spring Cloud Bus for push refresh, @RefreshScope beans; AWS AppConfig, Azure App Configuration.',
    tradeoffs: [
      'Consistent, audited config across services, but a bad value now reaches every service at once — roll out gradually.',
      'If it is down, running services keep their last config, but new instances may not start.',
      'Secrets belong in a secrets manager, not in plain config.',
    ],
    interviewTips: [
      'Separate static config (needs restart) from dynamic config and feature flags.',
      'Explain the refresh delay and how you would roll back a bad change.',
      'Version config in Git so every change is reviewed and reversible.',
    ],
  },
  security: {
    defaultPorts: [8888],
    threats: [
      'Secrets stored in plain-text config',
      'Unauthenticated config endpoint exposing settings',
    ],
    controls: [
      'Keep secrets in Vault / secrets manager',
      'Authenticate services; encrypt sensitive values',
    ],
  },
});

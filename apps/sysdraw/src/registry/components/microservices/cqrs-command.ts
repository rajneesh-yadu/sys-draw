import { z } from 'zod';
import { defineComponent } from '../../define';
import { GENERAL_PURPOSE_INSTANCES } from '../../presets';
import { scalingHelp } from '../../scaling-help';

export default defineComponent({
  id: 'microservices.cqrs-command',
  name: 'CQRS Command Side (write model)',
  category: 'microservices',
  tags: ['microservices', 'cqrs', 'service', 'write-model', 'stateless'],
  icon: 'pen-line',
  ports: [
    { id: 'commands', direction: 'in', protocols: ['http1', 'http2', 'grpc', 'amqp'] },
    {
      id: 'out',
      direction: 'out',
      protocols: [
        'postgres-wire',
        'mysql-wire',
        'kafka-wire',
        'amqp',
        'http1',
        'http2',
        'grpc',
        'tcp',
      ],
    },
  ],
  configSchema: z
    .object({
      validation: z
        .enum(['light', 'rich-domain'])
        .describe(
          'rich-domain = load the aggregate and check business invariants on every command (more CPU)',
        )
        .meta({
          perfEffect: {
            'rich-domain': {
              write: 1.5,
              why: 'the aggregate is loaded and its invariants checked',
            },
          },
        }),
      optimisticLocking: z
        .boolean()
        .describe('Reject a command whose aggregate changed since it was read (version check)')
        .meta({ advanced: true }),
    })
    .meta(
      scalingHelp({
        replicas:
          'Interchangeable copies of the command handler behind a load balancer. They scale writes only: queries go to the read model, which scales separately.',
        autoscale: 'Adds or removes command-handler copies to hold the target utilisation.',
      }),
    ),
  defaults: { validation: 'rich-domain', optimisticLocking: true },
  instanceTypes: [...GENERAL_PURPOSE_INSTANCES],
  perf: {
    serviceTimeMs: { read: 5, write: 10 },
    maxConcurrencyPerInstance: 200,
    scaleCurve: 'linear',
    saturationBehavior: 'queue',
  },
  behaviors: ['configPerf', 'cqrsCommand'],
  docs: {
    summary:
      'The write half of CQRS: handles commands, enforces business rules on a model built for consistency, and lets read models catch up asynchronously.',
    howItWorks:
      'Command Query Responsibility Segregation uses different models for writing and reading. The command side validates a command against the aggregate, writes it (or appends an event) and publishes the change; projections update one or more read models shaped for each query. Connect it to its write store and to a CQRS read model; the update to the read model is asynchronous, so the command returns before reads reflect it. Java: Axon Framework command handlers, Spring with a separate query service.',
    tradeoffs: [
      'Reads and writes scale and evolve independently, but reads are eventually consistent.',
      'Two models, a projection pipeline and its failure modes: far more moving parts than CRUD.',
      'Worth it for read-heavy or complex domains, not for simple forms over a table.',
    ],
    interviewTips: [
      'Explain how a user sees their own write: return the new state, version the read, or read from the write side briefly.',
      'CQRS does not require event sourcing; they combine well but are separate decisions.',
      'Mention how to rebuild a read model: replay the events or re-scan the write store.',
    ],
  },
  security: {
    defaultPorts: [443],
    threats: [
      'Commands bypassing authorisation checks done only in the UI',
      'Mass-assignment of fields',
    ],
    controls: ['Authorise every command on the server', 'Explicit command DTOs with validation'],
  },
});

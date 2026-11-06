import { z } from 'zod';
import { defineComponent } from '../../define';
import { managedPerRequest, scalingHelp } from '../../scaling-help';

export default defineComponent({
  id: 'microservices.saga-orchestrator',
  name: 'Saga Orchestrator',
  category: 'microservices',
  tags: ['microservices', 'saga', 'orchestration', 'transactions', 'managed'],
  icon: 'workflow',
  providerNames: { aws: 'Step Functions', gcp: 'Workflows', azure: 'Durable Functions' },
  ports: [
    { id: 'in', direction: 'in', protocols: ['http1', 'http2', 'grpc', 'amqp', 'kafka-wire'] },
    { id: 'steps', direction: 'out', protocols: ['http1', 'http2', 'grpc', 'amqp', 'kafka-wire'] },
  ],
  configSchema: z
    .object({
      stepFailureRate: z
        .number()
        .min(0)
        .max(1)
        .describe(
          'Share of calls to each step that fail for a business reason (card declined, out of stock) and trigger compensation. Steps = the services this node calls, in connection order',
        ),
      durableState: z
        .boolean()
        .describe(
          'Persist saga state after every step, so a crashed orchestrator resumes where it stopped',
        )
        .meta({
          perfEffect: {
            true: {
              write: 1.5,
              writeAddMs: 2,
              why: 'each step transition is written to the saga log before the next call',
            },
          },
        }),
      stepTimeoutMs: z
        .number()
        .int()
        .min(10)
        .max(600_000)
        .describe(
          'Give up on a step after this long and compensate. Not simulated: set timeouts on the step connections',
        )
        .meta({ advanced: true }),
    })
    .meta(
      scalingHelp(
        managedPerRequest(
          'workflow engine',
          'Each saga instance is state in the engine, so any unit can drive any saga.',
        ),
      ),
    ),
  defaults: { stepFailureRate: 0.01, durableState: true, stepTimeoutMs: 5000 },
  instanceTypes: [{ id: 'managed', vCpu: 2, memGb: 4, netGbps: 10, costUsdPerHour: 0 }],
  perf: {
    serviceTimeMs: { read: 2, write: 4 },
    maxConcurrencyPerInstance: 1000,
    scaleCurve: 'linear',
    saturationBehavior: 'queue',
  },
  behaviors: ['configPerf', 'sagaOrchestrator'],
  docs: {
    summary:
      'Runs a business transaction that spans several services as a sequence of local steps, and undoes the completed ones with compensating actions when a later step fails.',
    howItWorks:
      'A distributed transaction (2PC) across services is slow and couples them, so a saga splits it into local transactions: reserve stock, charge card, book shipping. The orchestrator calls each step in order and records progress. If step k fails, it calls the compensations of steps k−1..1 in reverse (refund, release stock). The simulation calls the connected services in connection order and mixes the success path with every "fail at step k" path: P(success) = (1 − p)^N. Java: hand-rolled state machine, Spring State Machine, Axon or Temporal; Camunda/Zeebe as a BPMN engine.',
    tradeoffs: [
      'One place shows the saga state and owns the flow, but it is a central service every participant depends on.',
      'No isolation: other requests can see intermediate state (stock reserved, payment not yet taken) — use semantic locks or pending states.',
      'Compensations must be idempotent and must not fail; a refund is not an un-charge (fees, emails already sent).',
    ],
    interviewTips: [
      'Say why not 2PC: locks held across services, coordinator is a single point of failure, many stores do not support XA.',
      'Order steps so the ones most likely to fail, and cheapest to undo, run first.',
      'Orchestration vs choreography: orchestration for many steps or complex branching; choreography for 2–3 loosely coupled reactions.',
    ],
  },
  security: {
    defaultPorts: [443],
    threats: [
      'Replayed or forged start requests creating duplicate sagas',
      'Saga state log containing personal or payment data',
    ],
    controls: [
      'Idempotency key on the start request (saga id)',
      'Least-privilege role per step; encrypt the saga log',
    ],
  },
});

import { z } from 'zod';
import { defineComponent } from '../../define';
import { managedPerRequest, scalingHelp } from '../../scaling-help';

export default defineComponent({
  id: 'messaging.dead-letter-queue',
  name: 'Dead-Letter Queue',
  category: 'messaging',
  tags: ['queue', 'messaging', 'dlq', 'async', 'microservices', 'managed'],
  icon: 'archive-x',
  providerNames: {
    aws: 'SQS dead-letter queue',
    gcp: 'Pub/Sub dead-letter topic',
    azure: 'Service Bus dead-letter queue',
  },
  ports: [
    { id: 'failed', direction: 'in', protocols: ['http1', 'http2', 'amqp', 'kafka-wire'] },
    { id: 'redrive', direction: 'out', protocols: ['http1', 'http2', 'amqp', 'kafka-wire'] },
  ],
  configSchema: z
    .object({
      failedShare: z
        .number()
        .min(0)
        .max(1)
        .describe(
          'Share of the consumer’s messages that fail every attempt (poison messages, bugs) and are parked here. Connect it from the consumer',
        ),
      maxReceiveCount: z
        .number()
        .int()
        .min(1)
        .max(1000)
        .describe(
          'Deliveries a message gets before it is dead-lettered. Not simulated: explanation only',
        )
        .meta({ advanced: true }),
      retentionHours: z
        .number()
        .int()
        .min(1)
        .max(336)
        .describe('How long parked messages are kept before they expire')
        .meta({ advanced: true }),
    })
    .meta(
      scalingHelp(
        managedPerRequest(
          'dead-letter queue',
          'It only receives failed messages, so one unit is plenty.',
        ),
      ),
    ),
  defaults: { failedShare: 0.001, maxReceiveCount: 5, retentionHours: 336 },
  instanceTypes: [{ id: 'managed', vCpu: 2, memGb: 4, netGbps: 10, costUsdPerHour: 0 }],
  perf: {
    serviceTimeMs: { read: 5, write: 5 },
    maxConcurrencyPerInstance: 3000,
    scaleCurve: 'linear',
    saturationBehavior: 'queue',
  },
  behaviors: ['deadLetter'],
  docs: {
    summary:
      'Where a consumer parks messages it cannot process after several attempts, so one bad message does not block or endlessly retry the whole queue.',
    howItWorks:
      'The consumer retries a failing message up to maxReceiveCount times (with backoff); then it moves the message, with the error, to the DLQ and continues with the next one. Nothing consumes the DLQ automatically: an alarm fires, someone fixes the bug or the data, and redrives the messages back. The simulation sends only the failed share of the consumer’s traffic here, asynchronously, and shows how many messages pile up. Java: Spring Kafka DeadLetterPublishingRecoverer with DefaultErrorHandler, Spring AMQP dead-letter exchange, Spring Cloud Stream DLQ binding.',
    tradeoffs: [
      'Keeps the main queue flowing and preserves bad messages for analysis, but someone has to watch and redrive it.',
      'Redriving reorders messages; consumers that need order per key must handle it.',
      'Messages expire after the retention period — a forgotten DLQ silently loses data.',
    ],
    interviewTips: [
      'Distinguish transient failures (retry with backoff) from poison messages (dead-letter).',
      'Alarm on DLQ depth > 0 and store the failure reason with the message.',
      'Make redrive idempotent: the original may have been partly processed.',
    ],
  },
  security: {
    defaultPorts: [443, 5671],
    threats: [
      'Sensitive payloads kept for weeks in the DLQ',
      'Redrive tools with access to every queue',
    ],
    controls: ['Encrypt and limit DLQ retention', 'Separate, audited redrive permissions'],
  },
});

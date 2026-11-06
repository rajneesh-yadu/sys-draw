/**
 * M04 microservice review: a service consumes a queue or topic but has no dead-letter queue, so
 * a message it can never process (poison message) is retried forever, blocks its partition, or is
 * silently dropped. Satisfied when the consumer or the broker is connected to a dead-letter queue.
 * Fix: add a DLQ connected from the consumer.
 */
import type { Finding } from '@/core';
import { defineRule } from '../define';
import {
  defOf,
  edgeName,
  isDeadLetterDef,
  isMessagingDef,
  isServiceDef,
  nodeMap,
  outgoing,
} from '../design-tools';

const ID = 'rule.no-dlq-on-consumer';
const DLQ = 'messaging.dead-letter-queue';

export default defineRule({
  id: ID,
  title: 'Consumer without a dead-letter queue',
  category: 'reliability',
  severity: 'warning',
  tags: ['microservices', 'messaging', 'dlq', 'poison-message', 'consumer'],
  appliesTo: { categories: ['messaging'] },
  check: (ctx) => {
    const byId = nodeMap(ctx.graph);
    const hasDlq = (id: string) =>
      outgoing(ctx.graph, id).some((e) => isDeadLetterDef(defOf(ctx, byId.get(e.target))));
    const out: Finding[] = [];
    for (const e of ctx.graph.edges) {
      const broker = byId.get(e.source);
      const consumer = byId.get(e.target);
      const bdef = defOf(ctx, broker);
      if (!broker || !consumer || !isMessagingDef(bdef) || isDeadLetterDef(bdef)) continue;
      if (!isServiceDef(defOf(ctx, consumer))) continue;
      if (hasDlq(consumer.id) || hasDlq(broker.id)) continue;
      out.push({
        ruleId: ID,
        severity: 'warning',
        title: `"${consumer.label}" has no dead-letter queue`,
        message: `${edgeName(byId, e)}: when a message cannot be processed (bad data, a bug, a missing record), the consumer either retries it forever — blocking the messages behind it on that partition — or drops it and the work silently never happens.`,
        targetIds: [e.id, consumer.id],
        fix: 'Retry transient failures a few times with backoff, then move the message and its error to a dead-letter queue, alarm on its depth and redrive after fixing.',
      });
    }
    return out;
  },
  fix: (ctx, finding) => {
    const consumer = ctx.graph.nodes.find((x) => x.id === finding.targetIds[1]);
    if (!consumer || !ctx.components.get(DLQ)) return undefined;
    return {
      label: `Add a dead-letter queue for ${consumer.label}`,
      steps: [
        {
          kind: 'addNode',
          defId: DLQ,
          label: `${consumer.label} DLQ`,
          near: consumer.id,
          connectFrom: [consumer.id],
        },
      ],
    };
  },
  docs: {
    summary: 'Flags services that consume a queue or topic with no dead-letter queue connected.',
    why: 'Delivery is at-least-once and some messages fail every time. Without a DLQ, one poison message stalls a partition (Kafka keeps order per partition) or loops forever in a queue, and dropping it loses the business event without a trace.',
    howToFix:
      'Classify errors: retry transient ones with backoff; after N attempts publish the message with its error to a DLQ (Spring Kafka DeadLetterPublishingRecoverer, SQS redrive policy, RabbitMQ dead-letter exchange). Alarm on DLQ depth > 0 and redrive idempotently.',
  },
});

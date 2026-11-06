/**
 * deadLetter (M02): a dead-letter queue. A consumer that fails a message `maxReceiveCount` times
 * parks it here instead of blocking the queue. Only `failedShare` of the consumer's messages
 * arrive (`inbound` share), asynchronously. Nobody consumes a DLQ automatically:
 *   depth after D seconds = arrivals/s × D  (until someone fixes the cause and redrives)
 */
import { fmt, pct } from '../model/format';
import { num } from './lib/config';
import { defineBehavior } from './types';

export const failedShare = (node: Parameters<typeof num>[0]) =>
  Math.min(1, Math.max(0, num(node, 'failedShare') ?? 0));

export const behavior = defineBehavior({
  id: 'deadLetter',
  inbound: (node) => ({ share: failedShare(node), async: true }),
  finish({ node, stats, model, durationSec }) {
    const consumers = (model.out.get(node.id) ?? []).length;
    if (consumers === 0) stats.queueDepth += stats.servedRps * durationSec;
    const retention = num(node, 'retentionHours') ?? 336;
    stats.explain.deadLetter =
      `${pct(failedShare(node))} of the consumer's messages fail every attempt and land here: ${fmt(stats.servedRps)} msg/s` +
      (consumers === 0
        ? ` ⇒ ${fmt(stats.servedRps * durationSec)} parked after ${fmt(durationSec)} s. Alarm on depth > 0, fix the cause, then redrive; messages expire after ${fmt(retention)} h.`
        : `, picked up by ${consumers} redrive/inspection consumer(s).`);
  },
});

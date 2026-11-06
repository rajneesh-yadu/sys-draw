/**
 * eventStore (M02): event sourcing. State is the append-only list of events per aggregate.
 *   write (append, with an expected-version check) = S_w — sequential, cheap
 *   read (load an aggregate) = S_r + replayed × REPLAY_MS_PER_EVENT, where
 *     no snapshots:        replayed = eventsPerAggregate
 *     snapshot every k:    replayed = min(eventsPerAggregate, (k − 1) / 2) events after the last
 *                          snapshot on average, + one snapshot read (S_r)
 */
import { fmt } from '../model/format';
import type { CompiledNode } from '../model/types';
import { num } from './lib/config';
import { defineBehavior } from './types';

export const REPLAY_MS_PER_EVENT = 0.05;

export function replayedEvents(node: CompiledNode): { events: number; snapshot: boolean } {
  const n = Math.max(0, num(node, 'eventsPerAggregate') ?? 0);
  const k = Math.max(0, Math.round(num(node, 'snapshotEvery') ?? 0));
  if (k <= 0) return { events: n, snapshot: false };
  return { events: Math.min(n, (k - 1) / 2), snapshot: n >= k };
}

export const behavior = defineBehavior({
  id: 'eventStore',
  tune(node) {
    const { events, snapshot } = replayedEvents(node);
    const s = node.serviceTimeMs;
    const read = s.read * (snapshot ? 2 : 1) + events * REPLAY_MS_PER_EVENT;
    return { serviceTimeMs: { read, write: s.write } };
  },
  finish({ node, stats }) {
    const n = num(node, 'eventsPerAggregate') ?? 0;
    const k = num(node, 'snapshotEvery') ?? 0;
    const { events, snapshot } = replayedEvents(node);
    stats.explain.replay =
      `Loading an aggregate replays ${fmt(events)} events × ${REPLAY_MS_PER_EVENT} ms` +
      (snapshot ? ' after reading its latest snapshot' : '') +
      ` = ${fmt(node.serviceTimeMs.read)} ms of read work (aggregates hold ${fmt(n)} events` +
      (k > 0
        ? `, snapshot every ${fmt(k)}).`
        : '; no snapshots — reads get slower as history grows).') +
      ' Appends are sequential and never update in place; concurrent writers to one aggregate conflict on the expected version and retry.';
  },
});

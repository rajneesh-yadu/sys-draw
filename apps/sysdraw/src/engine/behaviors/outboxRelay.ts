/**
 * outboxRelay (M02): transactional outbox. The service writes its row AND an outbox row in one
 * database transaction; the relay later reads new outbox rows and publishes them to the broker.
 * Callers (the database) never wait for it (`inbound` async), so the write path is the DB commit.
 *   polling:      work per event = S + POLL_QUERY_MS ÷ batchSize (one SELECT … FOR UPDATE SKIP
 *                 LOCKED + UPDATE per batch); delivery delay ≈ pollIntervalMs / 2 + Wq + S
 *   log-tailing:  (CDC, Debezium) reads the WAL stream: work = S; delay ≈ Wq + S
 * Delivery is at-least-once: a relay that crashes after publishing, before marking the row sent,
 * publishes it again.
 */
import { fmt } from '../model/format';
import { num, str } from './lib/config';
import { defineBehavior } from './types';

export const POLL_QUERY_MS = 5;

export const behavior = defineBehavior({
  id: 'outboxRelay',
  inbound: () => ({ async: true }),
  tune(node) {
    if (str(node, 'mode') === 'log-tailing') return undefined;
    const batch = Math.max(1, num(node, 'batchSize') ?? 100);
    const s = node.serviceTimeMs;
    const add = POLL_QUERY_MS / batch;
    return { serviceTimeMs: { read: s.read + add, write: s.write + add } };
  },
  finish({ node, stats }) {
    const tailing = str(node, 'mode') === 'log-tailing';
    const poll = num(node, 'pollIntervalMs') ?? 100;
    const batch = Math.max(1, num(node, 'batchSize') ?? 100);
    const own = stats.wqMs + stats.responseMs.mean;
    const delay = (tailing ? 0 : poll / 2) + own;
    stats.explain.outbox =
      (tailing
        ? `Log tailing (CDC): reads committed outbox rows from the database log, no polling queries. `
        : `Polling every ${fmt(poll)} ms, ${fmt(batch)} rows per batch: + ${POLL_QUERY_MS} ms ÷ ${fmt(batch)} = ${fmt(POLL_QUERY_MS / batch)} ms of query work per event. `) +
      `Event reaches the broker ≈ ${tailing ? '' : `${fmt(poll)}/2 + `}Wq + S = ${fmt(delay)} ms after the commit, off the request path. ` +
      'The row and its event commit together (no lost or phantom events); delivery is at-least-once, so consumers must be idempotent.';
  },
});

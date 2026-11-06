/**
 * discovery (M02): service registry. Instances register and heartbeat; callers look endpoints up
 * and cache them, so only the cache misses reach the registry (`inbound` share = 1 − hit rate).
 * A crashed instance stays in callers' caches until the registry evicts it AND their cache expires:
 *   stale window ≈ heartbeatSec × missedHeartbeats + clientCacheTtlSec
 */
import { fmt, pct } from '../model/format';
import { num } from './lib/config';
import { defineBehavior } from './types';

export const clientCacheShare = (node: Parameters<typeof num>[0]) =>
  1 - Math.min(1, Math.max(0, num(node, 'clientCacheHitRate') ?? 0));

export const behavior = defineBehavior({
  id: 'discovery',
  inbound: (node) => ({ share: clientCacheShare(node) }),
  finish({ node, stats }) {
    const hb = num(node, 'heartbeatSec') ?? 30;
    const missed = num(node, 'missedHeartbeats') ?? 3;
    const ttl = num(node, 'clientCacheTtlSec') ?? 30;
    stats.explain.discovery =
      `Callers cache lookups: only ${pct(clientCacheShare(node))} of requests ask the registry (${fmt(stats.lambda)} lookups/s). ` +
      `A crashed instance is still handed out for ≈ ${fmt(hb)} s × ${fmt(missed)} missed heartbeats + ${fmt(ttl)} s client cache = ${fmt(hb * missed + ttl)} s — pair discovery with retries on another instance. ` +
      'If the registry is down, callers keep using cached endpoints (fail static).';
  },
});

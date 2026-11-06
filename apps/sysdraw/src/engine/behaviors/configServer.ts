/**
 * configServer (M02): central configuration. Services read config at startup and refresh it in
 * the background, so requests almost never reach it (`inbound` share = 1 − clientCacheHitRate).
 *   a change reaches every instance within refreshIntervalSec (≈ refreshIntervalSec / 2 on average)
 *   unless pushed (Spring Cloud Bus / watch), ≈ push latency.
 */
import { fmt, pct } from '../model/format';
import { bool, num } from './lib/config';
import { clientCacheShare } from './discovery';
import { defineBehavior } from './types';

export const behavior = defineBehavior({
  id: 'configServer',
  inbound: (node) => ({ share: clientCacheShare(node) }),
  finish({ node, stats }) {
    const refresh = num(node, 'refreshIntervalSec') ?? 60;
    const push = bool(node, 'pushUpdates') === true;
    stats.explain.config =
      `Only ${pct(clientCacheShare(node))} of requests read config remotely (${fmt(stats.lambda)} reads/s); the rest use the local copy. ` +
      (push
        ? 'Changes are pushed to instances (bus / watch): they apply in about a second.'
        : `A change reaches all instances within ${fmt(refresh)} s (≈ ${fmt(refresh / 2)} s on average) — roll out risky changes behind a flag.`) +
      ' If the config server is down, running services keep their last config; new instances may fail to start.';
  },
});

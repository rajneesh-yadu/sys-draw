/**
 * bff (M02): backend for frontend. One call from the client fans out to the services a screen
 * needs and returns one tailored response, so the client pays its (slow, mobile) round trip once
 * instead of once per service:  round trips saved = calls − 1.
 * The simulation runs the fan-out calls one after another (latencies add); a BFF that calls them
 * in parallel waits only for the slowest, so real latency is lower.
 */
import { fmt } from '../model/format';
import { defineBehavior } from './types';

export const behavior = defineBehavior({
  id: 'bff',
  finish({ node, stats, model, statsOf }) {
    const out = (model.out.get(node.id) ?? []).filter((e) => e.sync);
    const means = out.map((e) => statsOf(e.target)?.responseMs.mean ?? 0);
    const sum = means.reduce((a, b) => a + b, 0);
    const max = means.reduce((a, b) => Math.max(a, b), 0);
    stats.explain.bff =
      out.length === 0
        ? 'No backend services connected.'
        : `One client request → ${out.length} backend calls aggregated here: the client saves ${out.length - 1} round trip(s) over its own network. ` +
          `Simulated sequentially (Σ service means ${fmt(sum)} ms); in parallel the wait would be the slowest, ≈ ${fmt(max)} ms. ` +
          'Keep one BFF per client type (web, mobile) and no business rules in it.';
  },
});

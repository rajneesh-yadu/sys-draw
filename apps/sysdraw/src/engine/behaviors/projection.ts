/**
 * projection (M02): a CQRS read model — a denormalised view built from the write side's events.
 * Writes into it are projection updates the writer never waits for (`inbound` async for writes);
 * queries read it synchronously. Staleness (projection lag) a reader can see:
 *   lag ≈ batchIntervalMs / 2 + Wq + S_write   (+ the upstream async hops, e.g. broker lag)
 * When updates arrive faster than the projector applies them, a backlog builds and the lag grows
 * by backlog ÷ capacity.
 */
import { fmt } from '../model/format';
import { num } from './lib/config';
import { defineBehavior } from './types';

export function projectionLagMs(batchIntervalMs: number, wqMs: number, writeMs: number): number {
  return batchIntervalMs / 2 + wqMs + writeMs;
}

export const behavior = defineBehavior({
  id: 'projection',
  inbound: (_node, op) => (op === 'write' ? { async: true } : undefined),
  finish({ node, stats, durationSec }) {
    const batch = num(node, 'batchIntervalMs') ?? 0;
    const w = node.responseServiceMs?.write ?? node.serviceTimeMs.write;
    let lag = projectionLagMs(batch, stats.wqMs, w);
    let backlog = '';
    if (stats.rps.write > 0 && stats.saturated) {
      const behind = (stats.queueDepth / Math.max(1e-9, stats.capacityRps)) * 1000;
      lag += behind;
      backlog = ` + backlog ${fmt(stats.queueDepth)} updates ÷ ${fmt(stats.capacityRps)}/s = ${fmt(behind)} ms after ${fmt(durationSec)} s`;
    }
    stats.explain.staleness =
      stats.rps.write === 0
        ? 'No projection updates reach this read model: connect the write side (or its event stream) to it.'
        : `Projection lag ≈ batch ${fmt(batch)}/2 + Wq ${fmt(stats.wqMs)} + apply ${fmt(w)} ms${backlog} = ${fmt(lag)} ms (plus upstream broker lag). ` +
          'A user who just wrote may not see the change yet: read-your-writes needs the write model or a version check.';
  },
});

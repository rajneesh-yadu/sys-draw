/**
 * strangler (M02): strangler-fig facade in front of a legacy system being migrated. Its legacy
 * target is the outgoing edge whose target's label contains `legacyLabel` (default "Monolith"),
 * else its FIRST outgoing edge; the other targets are the new services.
 *   legacy gets (1 − migratedShare) of requests; the new services share migratedShare evenly
 *   (each one owns some routes). No new service yet ⇒ everything goes to the legacy system.
 * Explicit flow paths pick their own route and are not split.
 */
import { choice } from '../model/expr';
import { fmt, pct } from '../model/format';
import type { CompiledNode } from '../model/types';
import { num, str } from './lib/config';
import { type Call, defineBehavior } from './types';

export function migratedShare(node: CompiledNode): number {
  return Math.min(1, Math.max(0, num(node, 'migratedShare') ?? 0));
}

/** Index of the legacy target among a node's outgoing targets (labels in edge order). */
export function legacyIndex(node: CompiledNode, labels: readonly string[]): number {
  const want = (str(node, 'legacyLabel') ?? 'Monolith').trim().toLowerCase();
  const i = want ? labels.findIndex((l) => l.toLowerCase().includes(want)) : -1;
  return i === -1 ? 0 : i;
}

function split(node: CompiledNode, calls: readonly Call[]) {
  const li = legacyIndex(
    node,
    calls.map((c) => c.target.label),
  );
  return { legacy: calls[li], fresh: calls.filter((_, i) => i !== li) };
}

export const behavior = defineBehavior({
  id: 'strangler',
  routeOut({ node, calls }) {
    const sync = calls.filter((c) => c.edge.sync);
    if (sync.length < 2) return undefined;
    const { legacy, fresh } = split(node, sync);
    if (!legacy) return undefined;
    const m = migratedShare(node);
    return choice([
      { p: 1 - m, expr: legacy.expr },
      ...fresh.map((c) => ({ p: m / fresh.length, expr: c.expr })),
    ]);
  },
  finish({ node, stats, model }) {
    const out = (model.out.get(node.id) ?? []).filter((e) => e.sync);
    const label = (id: string) => model.nodes.get(id)?.label ?? id;
    if (out.length < 2) {
      stats.explain.strangler =
        'Connect the legacy system and at least one new service: the facade then routes migrated traffic to the new services.';
      return;
    }
    const labels = out.map((e) => label(e.target));
    const li = legacyIndex(node, labels);
    const m = migratedShare(node);
    stats.explain.strangler =
      `${pct(1 - m)} of requests (${fmt(stats.servedRps * (1 - m))} rps) still go to "${labels[li]}"; ` +
      `${pct(m)} are migrated, split over ${out.length - 1} new service(s). ` +
      'Move one route at a time, compare responses (shadow traffic), and keep a switch to route back.';
  },
});

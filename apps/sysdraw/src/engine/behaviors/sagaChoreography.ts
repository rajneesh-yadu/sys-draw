/**
 * sagaChoreography (M02): no coordinator — the node is the event channel. The first service
 * reacts to the caller's event, publishes its own, the next one reacts, and so on (its outgoing
 * edges in graph order, or the explicit path chain after it). The caller only waits for the
 * publish; the whole chain, compensating events included (lib/saga.ts), runs asynchronously.
 *   end-to-end completion ≈ Σ (event delivery + step) — eventual, visible only through tracing.
 */
import { asyncExpr } from '../model/expr';
import { fmt, pct } from '../model/format';
import { num } from './lib/config';
import { flattenChain, sagaExpr, sagaStats } from './lib/saga';
import { stepFailureRate } from './sagaOrchestrator';
import { defineBehavior } from './types';

export const behavior = defineBehavior({
  id: 'sagaChoreography',
  routeOut({ node, calls }) {
    if (calls.length === 0) return undefined;
    return asyncExpr(
      sagaExpr(
        calls.map((c) => c.expr),
        stepFailureRate(node),
      ),
    );
  },
  routeRest({ node, rest }) {
    const steps = flattenChain(rest);
    if (steps.length === 0) return undefined;
    return asyncExpr(sagaExpr(steps, stepFailureRate(node)));
  },
  finish({ node, stats, model, statsOf }) {
    const out = model.out.get(node.id) ?? [];
    const p = stepFailureRate(node);
    const s = sagaStats(out.length, p);
    const delivery = num(node, 'deliveryDelayMs') ?? 0;
    const stepMs = out.reduce((sum, e) => sum + (statsOf(e.target)?.responseMs.mean ?? 0), 0);
    const hop = delivery + stats.responseMs.mean;
    stats.explain.saga =
      out.length === 0
        ? 'No participants subscribed: connect the services that react to the events, in order.'
        : `${out.length} services react one after another; the caller only waits for the publish. ` +
          `Happy-path completion ≈ ${out.length} × (delivery ${fmt(delivery)} ms + publish ${fmt(stats.responseMs.mean)} ms) + steps ${fmt(stepMs)} ms = ${fmt(out.length * hop + stepMs)} ms, eventually. ` +
          `P(all succeed) = ${pct(s.success)}; E[compensating events] = ${fmt(s.compensations)} per saga. No one place knows the saga's state: trace it by correlation id.`;
  },
});

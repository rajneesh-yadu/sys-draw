/**
 * sagaOrchestrator (M02): a central coordinator calls each participant in turn (its SYNC
 * outgoing edges in graph order, or the explicit path steps after it) and, when a step fails for
 * a business reason (`stepFailureRate` = p), calls the compensations of the completed steps in
 * reverse (lib/saga.ts). The caller waits for the whole saga, so its latency is a mixture:
 * success = Σ all steps; failure at k = Σ steps 1..k + Σ compensations k−1..1.
 * Async edges (events, notifications) run after the saga, off the critical path.
 */
import { asyncExpr, seq } from '../model/expr';
import { fmt, pct } from '../model/format';
import { num } from './lib/config';
import { flattenChain, sagaExpr, sagaStats } from './lib/saga';
import { defineBehavior } from './types';

export const DEFAULT_STEP_FAILURE_RATE = 0.01;

export const stepFailureRate = (node: Parameters<typeof num>[0]) =>
  num(node, 'stepFailureRate') ?? DEFAULT_STEP_FAILURE_RATE;

export const behavior = defineBehavior({
  id: 'sagaOrchestrator',
  routeOut({ node, calls, combine }) {
    const steps = calls.filter((c) => c.edge.sync);
    if (steps.length === 0) return undefined;
    const rest = calls.filter((c) => !c.edge.sync);
    return seq([
      sagaExpr(
        steps.map((c) => c.expr),
        stepFailureRate(node),
      ),
      rest.length > 0 ? asyncExpr(combine(rest)) : seq([]),
    ]);
  },
  routeRest({ node, rest, model }) {
    const out = model.out.get(node.id) ?? [];
    const steps = flattenChain(rest, (id) => out.find((e) => e.target === id)?.id);
    if (steps.length === 0) return undefined;
    return sagaExpr(steps, stepFailureRate(node));
  },
  finish({ node, stats, model }) {
    const n = (model.out.get(node.id) ?? []).filter((e) => e.sync).length;
    const p = stepFailureRate(node);
    const s = sagaStats(n, p);
    stats.explain.saga =
      n === 0
        ? 'No participant services connected (sync edges): connect the services the saga calls, in step order.'
        : `${n} steps called in order, each fails with p = ${pct(p)}. P(all succeed) = (1 − p)^${n} = ${pct(s.success)}; ` +
          `failing at step k runs compensations k−1..1, E[compensations] = Σ (1−p)^(k−1)·p·(k−1) = ${fmt(s.compensations)} per saga. ` +
          `Calls per saga to each step: ${s.visits.map((v) => fmt(v)).join(', ')} (forward + compensation).`;
  },
});

/**
 * Saga math (M02), shared by the orchestrated and choreographed saga behaviors.
 *
 * N steps run in order; each fails for a business reason (payment declined, out of stock) with
 * probability p. A saga that fails at step k has run steps 1..k and then runs the compensations of
 * steps k−1..1 in reverse (step k failed, so it has nothing to undo):
 *   P(fail at k)   = (1 − p)^(k−1) × p          P(success) = (1 − p)^N
 *   E[compensations] = Σ_k P(fail at k) × (k − 1)
 *   visits of step i  = P(reach i) + P(compensate i) = (1 − p)^(i−1) + Σ_{k>i} P(fail at k)
 * A compensation is one more call to the same service (same subtree), so it loads it again.
 */
import { choice, EMPTY, type Expr, seq } from '../../model/expr';

export interface SagaStats {
  steps: number;
  success: number;
  compensations: number;
  /** Expected calls per saga to each step's service (forward + compensation). */
  visits: number[];
}

export function sagaStats(steps: number, p: number): SagaStats {
  const n = Math.max(0, Math.round(steps));
  const q = 1 - Math.min(1, Math.max(0, p));
  const failAt = (k: number) => q ** (k - 1) * (1 - q);
  let comp = 0;
  for (let k = 1; k <= n; k++) comp += failAt(k) * (k - 1);
  const visits: number[] = [];
  for (let i = 1; i <= n; i++) {
    let v = q ** (i - 1);
    for (let k = i + 1; k <= n; k++) v += failAt(k);
    visits.push(v);
  }
  return { steps: n, success: q ** n, compensations: comp, visits };
}

/** The saga as a mixture over "all steps succeed" and "fails at step k, then compensates". */
export function sagaExpr(steps: readonly Expr[], p: number): Expr {
  if (steps.length === 0) return EMPTY;
  const q = 1 - Math.min(1, Math.max(0, p));
  const options = [{ p: q ** steps.length, expr: seq(steps) }];
  for (let k = 1; k <= steps.length; k++) {
    const forward = steps.slice(0, k);
    const undo = steps.slice(0, k - 1).reverse();
    options.push({ p: q ** (k - 1) * (1 - q), expr: seq([...forward, ...undo]) });
  }
  return choice(options);
}

/**
 * An explicit flow path after the saga node is a call CHAIN (each step's `then` is the next step).
 * Flatten it into separate steps, each called by the saga node itself; `edgeTo` finds the saga
 * node's own edge to a step (undefined = keep the path's edge).
 */
export function flattenChain(rest: Expr, edgeTo?: (nodeId: string) => string | undefined): Expr[] {
  const steps: Expr[] = [];
  let e: Expr = rest;
  while (e.k === 'visit') {
    const edgeId = edgeTo?.(e.nodeId) ?? e.edgeId;
    const step: Expr & { k: 'visit' } = { ...e, then: EMPTY };
    if (edgeId !== undefined) step.edgeId = edgeId;
    else delete step.edgeId;
    steps.push(step);
    e = e.then;
  }
  if (e.k !== 'empty') steps.push(e); // async tail or anything else stays as the last part
  return steps;
}

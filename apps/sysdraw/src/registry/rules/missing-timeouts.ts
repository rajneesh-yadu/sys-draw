/**
 * M04 microservice review, two timeout mistakes on synchronous calls between services:
 * 1. no timeout on a call that involves a microservice component (saga orchestrator → step, BFF →
 *    backend, strangler → legacy). Plain service → service calls are rule.no-timeout-sync-call.
 * 2. inverted timeouts: a service's call downstream can take longer (timeout × attempts) than its
 *    own caller waits for it, so it keeps working — and retrying — after the caller gave up.
 * Fix: 1 s (or 3 × the callee p99); for inverted ones, 80 % of the caller's budget per attempt.
 */
import type { EdgeInstance, Finding, NodeInstance } from '@/core';
import { defineRule } from '../define';
import {
  defOf,
  edgeName,
  incoming,
  isComputeDef,
  isServiceDef,
  metricsOf,
  nodeMap,
  numberAt,
} from '../design-tools';

const ID = 'rule.missing-timeouts';
const DEFAULT_TIMEOUT_MS = 1000;
const BUDGET_SHARE = 0.8;

/** How long the caller waits on this edge: the edge timeout, else the caller node's own timeout. */
const callerWaitMs = (e: EdgeInstance, src: NodeInstance | undefined) =>
  e.config.timeoutMs ?? (src ? numberAt(src.config, 'timeoutMs') : undefined);

/** Worst case a call takes before giving up: timeout × (retries + 1), backoff ignored. */
const budgetMs = (e: EdgeInstance) =>
  e.config.timeoutMs === undefined ? undefined : e.config.timeoutMs * ((e.config.retries ?? 0) + 1);

const floor50 = (v: number) => Math.max(50, Math.floor(v / 50) * 50);

export default defineRule({
  id: ID,
  title: 'Missing or inverted timeouts',
  category: 'reliability',
  severity: 'warning',
  tags: ['microservices', 'timeouts', 'deadlines', 'cascading-failure'],
  appliesTo: { categories: ['compute', 'microservices'] },
  check: (ctx) => {
    const byId = nodeMap(ctx.graph);
    const out: Finding[] = [];
    for (const e of ctx.graph.edges) {
      if (!e.sync) continue;
      const src = byId.get(e.source);
      const tgt = byId.get(e.target);
      const sdef = defOf(ctx, src);
      const tdef = defOf(ctx, tgt);
      if (!src || !tgt || !isServiceDef(sdef) || !isServiceDef(tdef)) continue;

      if (e.config.timeoutMs === undefined) {
        if (isComputeDef(sdef) && isComputeDef(tdef)) continue; // rule.no-timeout-sync-call
        out.push({
          ruleId: ID,
          severity: 'warning',
          title: `No timeout on ${edgeName(byId, e)}`,
          message: `${edgeName(byId, e)} has no timeout. If "${tgt.label}" hangs, "${src.label}" waits with it, its own callers time out first, and the work piles up behind the stuck call.`,
          targetIds: [e.id],
          fix: 'Set a timeout a little above the callee’s p99 and smaller than what the caller of this service waits.',
        });
        continue;
      }

      // Inverted: the call downstream outlives what this service's callers wait for it.
      const budget = budgetMs(e)!;
      const waits = incoming(ctx.graph, src.id)
        .filter((x) => x.sync)
        .map((x) => callerWaitMs(x, byId.get(x.source)))
        .filter((v): v is number => v !== undefined);
      if (waits.length === 0) continue;
      const callerWait = Math.min(...waits);
      if (budget < callerWait) continue;
      const attempts = (e.config.retries ?? 0) + 1;
      out.push({
        ruleId: ID,
        severity: 'warning',
        title: `${edgeName(byId, e)} outlives its caller’s timeout`,
        message: `Callers of "${src.label}" give up after ${callerWait} ms, but ${edgeName(byId, e)} may take ${e.config.timeoutMs} ms${attempts > 1 ? ` × ${attempts} attempts = ${budget} ms` : ''}. When "${tgt.label}" is slow, "${src.label}" keeps waiting and retrying for answers nobody is waiting for, and the caller's own retry starts a second copy of the work.`,
        targetIds: [e.id],
        fix: `Make timeouts shrink downstream: each attempt at most ${floor50((BUDGET_SHARE * callerWait) / attempts)} ms here, or pass a deadline with the request and stop when it is spent.`,
      });
    }
    return out;
  },
  fix: (ctx, finding) => {
    const e = ctx.graph.edges.find((x) => x.id === finding.targetIds[0]);
    if (!e) return undefined;
    const byId = nodeMap(ctx.graph);
    if (e.config.timeoutMs === undefined) {
      const p99 = metricsOf(ctx, e.target)?.latencyMs.p99;
      const timeoutMs =
        p99 !== undefined ? Math.max(250, Math.ceil((3 * p99) / 50) * 50) : DEFAULT_TIMEOUT_MS;
      return {
        label: `Set a ${timeoutMs} ms timeout`,
        steps: [{ kind: 'setEdgeConfig', edgeId: e.id, config: { timeoutMs } }],
      };
    }
    const waits = incoming(ctx.graph, e.source)
      .filter((x) => x.sync)
      .map((x) => callerWaitMs(x, byId.get(x.source)))
      .filter((v): v is number => v !== undefined);
    if (waits.length === 0) return undefined;
    const attempts = (e.config.retries ?? 0) + 1;
    const timeoutMs = floor50((BUDGET_SHARE * Math.min(...waits)) / attempts);
    if (timeoutMs * attempts >= Math.min(...waits)) return undefined;
    return {
      label: `Lower the timeout to ${timeoutMs} ms per attempt`,
      steps: [{ kind: 'setEdgeConfig', edgeId: e.id, config: { timeoutMs } }],
    };
  },
  docs: {
    summary:
      'Flags service calls through microservice components that have no timeout, and downstream timeouts longer than what the caller waits.',
    why: 'Timeouts must shrink as a request goes deeper. A service that waits (and retries) longer than its caller does useless work after the caller gave up, holds threads and connections, and the caller’s own retry doubles the load on the struggling dependency.',
    howToFix:
      'Set a timeout on every remote call, a little above the callee’s p99. Budget downstream: timeout × attempts must stay below the caller’s timeout. Better, propagate a deadline (gRPC deadlines, a request header) and stop work when it expires.',
  },
});

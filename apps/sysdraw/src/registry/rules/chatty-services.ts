/**
 * M04 microservice review: one incoming request fans out into many synchronous calls between
 * services (chatty services / chatty I/O). Counted per entry service (a service called by a
 * client, gateway or load balancer) as the synchronous service-to-service connections reachable
 * from it; ≥ 6 is reported. With a simulation result the message adds the measured calls per
 * request (retries and saga compensations included).
 */
import type { Finding } from '@/core';
import { defineRule } from '../define';
import {
  defOf,
  incoming,
  isServiceDef,
  metricsOf,
  nodeMap,
  round,
  syncServiceEdges,
} from '../design-tools';

const ID = 'rule.chatty-services';
const MAX_CALLS = 6;

export default defineRule({
  id: ID,
  title: 'Chatty services (many calls per request)',
  category: 'performance',
  severity: 'warning',
  tags: ['microservices', 'chatty', 'fan-out', 'latency', 'sync-calls'],
  appliesTo: { categories: ['compute', 'microservices'] },
  check: (ctx) => {
    const byId = nodeMap(ctx.graph);
    const edges = syncServiceEdges(ctx);
    const out = new Map<string, typeof edges>();
    for (const e of edges) out.set(e.source, [...(out.get(e.source) ?? []), e]);

    const findings: Finding[] = [];
    for (const n of ctx.graph.nodes) {
      if (!isServiceDef(defOf(ctx, n))) continue;
      const entry = incoming(ctx.graph, n.id).some(
        (e) => !isServiceDef(defOf(ctx, byId.get(e.source))),
      );
      if (!entry) continue;
      // Every sync service→service connection a request to `n` can reach.
      const seen = new Set<string>([n.id]);
      const calls: typeof edges = [];
      const queue = [n.id];
      while (queue.length > 0) {
        const id = queue.shift()!;
        for (const e of out.get(id) ?? []) {
          calls.push(e);
          if (!seen.has(e.target)) {
            seen.add(e.target);
            queue.push(e.target);
          }
        }
      }
      if (calls.length < MAX_CALLS) continue;
      const rpsIn = metricsOf(ctx, n.id)?.rpsIn ?? 0;
      const measured =
        rpsIn > 0
          ? calls.reduce((s, e) => s + (ctx.result?.perEdge[e.id]?.rps ?? 0), 0) / rpsIn
          : 0;
      const sim =
        measured > 0
          ? ` In the last simulation each request to it made ${round(measured, 1)} service calls on average.`
          : '';
      findings.push({
        ruleId: ID,
        severity: 'warning',
        title: `A request to "${n.label}" triggers ${calls.length} service calls`,
        message: `Serving one request to "${n.label}" can take ${calls.length} synchronous calls between ${seen.size} services. Each call adds a network round trip, serialisation and a chance to fail, and the slowest one sets the response time.${sim}`,
        targetIds: [n.id, ...calls.map((e) => e.id)],
        fix: 'Batch fine-grained calls into one coarse API (getOrderSummary instead of five gets), let an aggregator or BFF call in parallel, cache reference data locally, or move work that need not block the user to events.',
      });
    }
    return findings;
  },
  docs: {
    summary: `Flags requests that fan out into ${MAX_CALLS} or more synchronous calls between services.`,
    why: 'Service boundaries drawn too finely turn one user action into many small network calls. Each adds latency, cost and a failure point; together they make tail latency and availability worse than the monolith they replaced.',
    howToFix:
      'Design coarse-grained APIs around use cases, call independent services in parallel (API composition, BFF), keep a local read-only copy of data you keep asking for, and move non-blocking work to events. If two services always talk, consider merging them.',
  },
});

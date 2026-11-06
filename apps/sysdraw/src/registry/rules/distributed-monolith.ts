/**
 * M04 microservice review: a long chain of synchronous service-to-service calls (A → B → C → D):
 * the services cannot work, deploy or fail independently — a distributed monolith. Reported once
 * per chain start, with the longest chain from it. ≥ 4 services is a warning, ≥ 6 an error.
 */
import type { EdgeInstance, Finding } from '@/core';
import { defineRule } from '../define';
import { nodeMap, round, syncServiceEdges } from '../design-tools';

const ID = 'rule.distributed-monolith';
const MIN_CHAIN = 4;
const ERROR_CHAIN = 6;
const MAX_DEPTH = 16;
/** Availability of each service, for the compound-availability message. */
const EACH_UP = 0.999;

export default defineRule({
  id: ID,
  title: 'Distributed monolith (long synchronous call chain)',
  category: 'reliability',
  severity: 'warning',
  tags: ['microservices', 'coupling', 'sync-calls', 'availability'],
  appliesTo: { categories: ['compute', 'microservices'] },
  check: (ctx) => {
    const edges = syncServiceEdges(ctx);
    const out = new Map<string, EdgeInstance[]>();
    const hasCaller = new Set<string>();
    for (const e of edges) {
      out.set(e.source, [...(out.get(e.source) ?? []), e]);
      hasCaller.add(e.target);
    }
    // Roots: services that call others but no service calls them (fallback: every caller, for cycles).
    let roots = [...out.keys()].filter((id) => !hasCaller.has(id));
    if (roots.length === 0) roots = [...out.keys()];

    const longest = (id: string, seen: Set<string>): EdgeInstance[] => {
      if (seen.size >= MAX_DEPTH) return [];
      let best: EdgeInstance[] = [];
      for (const e of out.get(id) ?? []) {
        if (seen.has(e.target)) continue;
        seen.add(e.target);
        const rest = [e, ...longest(e.target, seen)];
        seen.delete(e.target);
        if (rest.length > best.length) best = rest;
      }
      return best;
    };

    const byId = nodeMap(ctx.graph);
    const findings: Finding[] = [];
    const reported = new Set<string>();
    for (const root of roots) {
      const chain = longest(root, new Set([root]));
      const nodes = [root, ...chain.map((e) => e.target)];
      if (nodes.length < MIN_CHAIN) continue;
      const key = nodes.join('>');
      if (reported.has(key)) continue;
      reported.add(key);
      const names = nodes.map((id) => byId.get(id)?.label ?? id);
      const severity = nodes.length >= ERROR_CHAIN ? 'error' : 'warning';
      const up = round(EACH_UP ** nodes.length * 100, 2);
      findings.push({
        ruleId: ID,
        severity,
        title: `${nodes.length} services in one synchronous chain from "${names[0]}"`,
        message: `${names.join(' → ')} call each other synchronously, so a request needs all ${nodes.length} to be up and fast at the same moment. Latencies add up, and availability multiplies: at 99.9 % each, the chain is up ${up} % (${round((1 - EACH_UP ** nodes.length) * 525_600)} min of failures a year). These services cannot fail or deploy independently — a distributed monolith.`,
        targetIds: [...nodes, ...chain.map((e) => e.id)],
        fix: 'Shorten the chain: let the first service publish an event and the rest react asynchronously, keep a local copy of the data it fetches (event-carried state), or merge services that always change together.',
      });
    }
    return findings;
  },
  docs: {
    summary: `Flags chains of ${MIN_CHAIN} or more services calling each other synchronously.`,
    why: 'Splitting a system into services only helps if they can work independently. When every request walks a chain of synchronous calls, the services are as coupled as a monolith — but now with network latency, partial failures and n deployments to coordinate.',
    howToFix:
      'Cut the chain where the caller does not need the answer now: publish an event (outbox) and let downstream services react. Cache or replicate reference data the caller keeps fetching. Use a saga for multi-service writes, and merge services whose boundaries are wrong.',
  },
});

/**
 * M04 microservice review: services that call each other synchronously in a cycle
 * (A → B → C → A). Each cycle (strongly connected component of the sync service-call graph) is
 * one finding. No automatic fix: one of the calls has to become an event or move.
 */
import type { Finding } from '@/core';
import { defineRule } from '../define';
import { nodeMap, syncServiceEdges } from '../design-tools';

const ID = 'rule.cyclic-service-dependencies';

/** Tarjan's strongly connected components over node ids. */
function components(ids: string[], next: Map<string, string[]>): string[][] {
  let index = 0;
  const idx = new Map<string, number>();
  const low = new Map<string, number>();
  const stack: string[] = [];
  const onStack = new Set<string>();
  const out: string[][] = [];
  const visit = (v: string) => {
    idx.set(v, index);
    low.set(v, index);
    index++;
    stack.push(v);
    onStack.add(v);
    for (const w of next.get(v) ?? []) {
      if (!idx.has(w)) {
        visit(w);
        low.set(v, Math.min(low.get(v)!, low.get(w)!));
      } else if (onStack.has(w)) low.set(v, Math.min(low.get(v)!, idx.get(w)!));
    }
    if (low.get(v) === idx.get(v)) {
      const comp: string[] = [];
      let w: string;
      do {
        w = stack.pop()!;
        onStack.delete(w);
        comp.push(w);
      } while (w !== v);
      out.push(comp);
    }
  };
  for (const v of ids) if (!idx.has(v)) visit(v);
  return out;
}

export default defineRule({
  id: ID,
  title: 'Cyclic service dependencies',
  category: 'reliability',
  severity: 'error',
  tags: ['microservices', 'coupling', 'cycles', 'sync-calls', 'deadlock'],
  appliesTo: { categories: ['compute', 'microservices'] },
  check: (ctx) => {
    const edges = syncServiceEdges(ctx);
    const next = new Map<string, string[]>();
    for (const e of edges) next.set(e.source, [...(next.get(e.source) ?? []), e.target]);
    const ids = [...new Set(edges.flatMap((e) => [e.source, e.target]))];
    const byId = nodeMap(ctx.graph);
    const out: Finding[] = [];
    for (const comp of components(ids, next)) {
      if (comp.length < 2) continue;
      const members = new Set(comp);
      const inCycle = edges.filter((e) => members.has(e.source) && members.has(e.target));
      const ordered = ctx.graph.nodes.filter((n) => members.has(n.id));
      const names = ordered.map((n) => `"${n.label}"`).join(', ');
      out.push({
        ruleId: ID,
        severity: 'error',
        title: `${comp.length} services call each other in a cycle`,
        message: `${names} depend on each other through synchronous calls (${inCycle.map((e) => `${byId.get(e.source)?.label} → ${byId.get(e.target)?.label}`).join(', ')}). None can be deployed, started or scaled on its own; a slowdown in one feeds back into itself, and a request that goes round the loop can exhaust every service's threads (distributed deadlock).`,
        targetIds: [...comp, ...inCycle.map((e) => e.id)],
        fix: 'Break the cycle: turn the call back "up" into an event the upstream service subscribes to, pass the data the downstream service needs in the request, or move the shared logic into one service.',
      });
    }
    return out;
  },
  docs: {
    summary: 'Flags services that depend on each other in a cycle of synchronous calls.',
    why: 'Dependencies between services should form a directed acyclic graph. A cycle means the services are one deployable unit in disguise: startup order is impossible, versions must change together, and load or latency in one loops back into itself.',
    howToFix:
      'Find the call that points "backwards" (usually a downstream service asking an upstream one for data). Replace it with an event, data passed in the original request, or a local copy; or merge the services if they are one domain concept.',
  },
});

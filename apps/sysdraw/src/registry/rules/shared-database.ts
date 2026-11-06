/**
 * M04 microservice review: two or more services read and write the same database directly, so
 * they are coupled through its schema and its capacity (the "shared database" anti-pattern).
 * Callers whose labels start with the same word ("Orders API", "Orders worker") count as one
 * service, and background workers (services fed only by queues, or by nothing, e.g. a cleanup job)
 * are counted as part of the service they work for. Outbox relays and CQRS read models are exempt
 * (they exist to share data safely).
 * No automatic fix: splitting data ownership is a design decision.
 */
import type { Finding } from '@/core';
import { defineRule } from '../define';
import {
  defOf,
  incoming,
  isDatabaseDef,
  isMessagingDef,
  isServiceDef,
  nodeMap,
  serviceKey,
} from '../design-tools';

const ID = 'rule.shared-database';

export default defineRule({
  id: ID,
  title: 'Database shared between services',
  category: 'scalability',
  severity: 'warning',
  tags: ['microservices', 'data-ownership', 'coupling', 'database-per-service'],
  appliesTo: { categories: ['database'] },
  check: (ctx) => {
    const byId = nodeMap(ctx.graph);
    const out: Finding[] = [];
    for (const db of ctx.graph.nodes) {
      const def = defOf(ctx, db);
      if (!isDatabaseDef(def) || (def?.behaviors ?? []).includes('projection')) continue;
      const owners = new Map<string, string[]>();
      for (const e of incoming(ctx.graph, db.id)) {
        const caller = byId.get(e.source);
        const cdef = defOf(ctx, caller);
        if (!caller || !isServiceDef(cdef) || (cdef?.behaviors ?? []).includes('outboxRelay'))
          continue;
        // A worker fed only by queues (or a scheduled job) belongs to the service it works for.
        const callable = incoming(ctx.graph, caller.id).some(
          (x) => !isMessagingDef(defOf(ctx, byId.get(x.source))),
        );
        if (!callable) continue;
        const key = serviceKey(caller);
        owners.set(key, [...(owners.get(key) ?? []), caller.id]);
      }
      if (owners.size < 2) continue;
      const callers = [...owners.values()].flat();
      const names = callers.map((id) => `"${byId.get(id)?.label ?? id}"`).join(', ');
      out.push({
        ruleId: ID,
        severity: 'warning',
        title: `"${db.label}" is shared by ${owners.size} services`,
        message: `${names} all use "${db.label}" directly. A schema change in one breaks the others, one service's heavy queries slow everyone down, and no service owns the data, so they cannot be deployed or scaled independently.`,
        targetIds: [db.id, ...callers],
        fix: 'Give each service its own database (database per service). Other services ask the owner through its API, or keep a local copy updated from its events (outbox + consumer, CDC).',
      });
    }
    return out;
  },
  docs: {
    summary: 'Flags databases that two or more different services connect to directly.',
    why: 'Microservices are only independent if each owns its data. A shared database couples services at the schema level (one migration breaks the others), at runtime (locks and load spill over) and organisationally (nobody owns the tables).',
    howToFix:
      'Assign each table to one service. Others read through that service’s API or keep a read-only copy fed by its events (transactional outbox, change data capture). While migrating, a shared database is a temporary step: plan which service owns each table.',
  },
});

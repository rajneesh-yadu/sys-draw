/**
 * M04 microservice review: a call that writes is retried (edge `retries` > 0) without an
 * idempotency key (edge `idempotencyKey`), so a retry after a timeout — when the first attempt
 * actually succeeded — applies the write twice (double charge, duplicate order). Writes are read
 * from the scenario's flows; when no flow names the target, the retried call is assumed to write.
 * Payment-like labels make it an error. Fix: turn on the idempotency key.
 */
import type { Finding } from '@/core';
import { defineRule } from '../define';
import { defOf, edgeName, isDatabaseDef, isServiceDef, nodeMap, writeShare } from '../design-tools';

const ID = 'rule.non-idempotent-retried-writes';
const PAYMENT = /pay|checkout|billing|charge|ledger|wallet|psp|card/i;

export default defineRule({
  id: ID,
  title: 'Retried writes without an idempotency key',
  category: 'reliability',
  severity: 'warning',
  tags: ['microservices', 'idempotency', 'retries', 'exactly-once', 'duplicates'],
  appliesTo: { categories: ['compute', 'microservices'] },
  check: (ctx) => {
    const byId = nodeMap(ctx.graph);
    const out: Finding[] = [];
    for (const e of ctx.graph.edges) {
      const retries = e.config.retries ?? 0;
      if (!e.sync || retries === 0 || e.config.idempotencyKey === true) continue;
      const src = byId.get(e.source);
      const tgt = byId.get(e.target);
      const tdef = defOf(ctx, tgt);
      if (!src || !tgt || !(isServiceDef(tdef) || isDatabaseDef(tdef))) continue;
      const share = writeShare(ctx, tgt.id);
      if (share !== undefined && share === 0) continue;
      const payment = PAYMENT.test(tgt.label) || PAYMENT.test(src.label);
      const severity = payment ? 'error' : 'warning';
      out.push({
        ruleId: ID,
        severity,
        title: `${edgeName(byId, e)} retries writes without an idempotency key`,
        message: `${edgeName(byId, e)} retries up to ${retries}×. A timeout does not mean the write failed: if the first attempt succeeded but its answer was lost, the retry applies it again${payment ? ' — the customer is charged twice' : ' (a duplicate order, reservation or message)'}.`,
        targetIds: [e.id],
        fix: 'Send an idempotency key with every write (one per business operation, reused by every retry) and have the target store key → result and return the stored result for repeats. Or stop retrying writes.',
      });
    }
    return out;
  },
  fix: (ctx, finding) => {
    const e = ctx.graph.edges.find((x) => x.id === finding.targetIds[0]);
    if (!e) return undefined;
    return {
      label: 'Send an idempotency key with retried writes',
      steps: [{ kind: 'setEdgeConfig', edgeId: e.id, config: { idempotencyKey: true } }],
    };
  },
  docs: {
    summary: 'Flags calls that retry writes without an idempotency key.',
    why: 'Retries make reads more reliable but make writes dangerous: the network gives at-least-once delivery, so the caller cannot tell "failed" from "succeeded, answer lost". Without deduplication at the receiver, every retry storm creates duplicates.',
    howToFix:
      'Have the caller create an idempotency key per operation (payment intent id, order id) and send it on every attempt. The receiver records key → result in the same transaction as the write (unique constraint) and returns the saved result for repeats. Keep keys longer than the retry window.',
  },
});

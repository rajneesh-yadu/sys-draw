/**
 * Transaction and consistency timeline (M03): what one business transaction does over time,
 * built from the steady-state run's mean times (deterministic, no sampling).
 *
 * - Saga (orchestrated): the orchestrator saves its state, then calls step 1, 2, … in order.
 *   step i takes  d_i = network(edge) + call(target)   where
 *   call(n) = Wq + S of n + Σ over its sync calls (network + call(child)), an LB's targets
 *   averaged, a cache's children × (1 − hit rate).
 *   Step N fails (chaos event "saga step fails") ⇒ the compensations of steps N−1..1 run in
 *   reverse, each one more call to the same service (≈ d_i, as in lib/saga.ts).
 * - Saga (choreographed): before every step (and compensation) the event travels through the
 *   channel: delivery delay + the channel's publish time.
 * - Transactional outbox: a data store a step writes to that feeds an outbox relay commits the
 *   row and the event together; the relay publishes it  (pollInterval/2 if polling) + Wq + S  later,
 *   the broker delivers it (+ its Wq + S), and every consumer applies it.
 * - CQRS read model (projection) consumers apply it after  batch/2 + Wq + S_write  — until then
 *   reads there show the old state (stale-read span, from the commit to the apply).
 * - Duplicate delivery: the outbox is at-least-once (a relay that crashes after publishing and
 *   before marking the row sent publishes it again at its next poll). An idempotency key on the
 *   consumer's edge makes the consumer ignore it; without one it is applied twice.
 */
import type { ChaosEvent, TransactionTimeline, TxnRun, TxnSpan } from '@/core';
import { num, str } from '../behaviors/lib/config';
import type { Expr } from '../model/expr';
import { fmt } from '../model/format';
import type { RoutedFlow } from '../model/route';
import type { CompiledEdge, CompiledNode, Model, NodeStats } from '../model/types';

export interface TxnContext {
  model: Model;
  stats: ReadonlyMap<string, NodeStats>;
  routed: readonly RoutedFlow[];
  /** Explicit flow paths by flow id (node ids); empty = inferred. */
  paths: ReadonlyMap<string, readonly string[]>;
  /** Mean network time of one call over an edge (ms). */
  edgeMs(edgeId: string): number;
  events: readonly ChaosEvent[];
}

const SAGA_BEHAVIORS = ['sagaOrchestrator', 'sagaChoreography'] as const;

function visited(e: Expr, out: Set<string>): void {
  switch (e.k) {
    case 'visit':
      out.add(e.nodeId);
      visited(e.then, out);
      return;
    case 'seq':
      for (const i of e.items) visited(i, out);
      return;
    case 'choice':
      for (const o of e.options) visited(o.expr, out);
      return;
    case 'async':
      visited(e.expr, out);
      return;
    case 'empty':
      return;
  }
}

const isSaga = (n: CompiledNode) => SAGA_BEHAVIORS.some((b) => n.behaviors.includes(b));
const isOrchestrator = (n: CompiledNode) => n.behaviors.includes('sagaOrchestrator');

export function buildTransactions(ctx: TxnContext): TransactionTimeline[] {
  const { model, stats } = ctx;
  const node = (id: string) => model.nodes.get(id);
  const label = (id: string) => node(id)?.label ?? id;
  const own = (id: string) => stats.get(id)?.responseMs.mean ?? 0;
  const out = (id: string) => model.out.get(id) ?? [];

  /** Mean time of one call into `id`, its synchronous downstream calls included. */
  const callCache = new Map<string, number>();
  const callMs = (id: string, seen: ReadonlySet<string> = new Set()): number => {
    const hit = callCache.get(id);
    if (hit !== undefined) return hit;
    if (seen.has(id)) return 0;
    const n = node(id);
    if (!n) return 0;
    const next = new Set(seen).add(id);
    const sync = out(id).filter((e) => e.sync);
    const child = (e: CompiledEdge) => ctx.edgeMs(e.id) + callMs(e.target, next);
    let down = 0;
    if (sync.length > 0) {
      if (n.behaviors.includes('loadBalancer'))
        down = sync.reduce((s, e) => s + child(e), 0) / sync.length;
      else down = sync.reduce((s, e) => s + child(e), 0);
      const hr = stats.get(id)?.hitRate;
      if (hr !== undefined) down *= 1 - hr;
    }
    const t = own(id) + down;
    callCache.set(id, t);
    return t;
  };

  /** Data stores reached synchronously from `id` (itself included) that feed an outbox relay. */
  const outboxStores = (id: string): { store: string; relay: CompiledEdge }[] => {
    const res: { store: string; relay: CompiledEdge }[] = [];
    const seen = new Set<string>();
    const walk = (cur: string) => {
      if (seen.has(cur)) return;
      seen.add(cur);
      for (const e of out(cur)) {
        if (node(e.target)?.behaviors.includes('outboxRelay')) res.push({ store: cur, relay: e });
        else if (e.sync) walk(e.target);
      }
    };
    walk(id);
    return res;
  };

  // Flows and the nodes they visit (all user regions together).
  const flows = new Map<string, { name: string; nodes: Set<string> }>();
  for (const f of ctx.routed) {
    const entry = flows.get(f.flowId) ?? { name: f.name, nodes: new Set<string>() };
    visited(f.expr, entry.nodes);
    flows.set(f.flowId, entry);
  }

  const result: TransactionTimeline[] = [];
  for (const [flowId, f] of flows) {
    const inFlow = [...f.nodes]
      .map((id) => node(id))
      .filter((n): n is CompiledNode => n !== undefined)
      .sort((a, b) => a.index - b.index);
    const sagas = inFlow.filter(isSaga);
    for (const saga of sagas) result.push(sagaTimeline(flowId, f.name, saga));
    if (sagas.length === 0) {
      const stores = inFlow.filter((n) => outboxStores(n.id).some((o) => o.store === n.id));
      for (const s of stores) result.push(outboxOnlyTimeline(flowId, f.name, s));
    }
  }
  return result;

  // ───────────────────────── builders ─────────────────────────

  function stepEdges(flowId: string, saga: CompiledNode): CompiledEdge[] {
    const candidates = out(saga.id).filter((e) => !isOrchestrator(saga) || e.sync);
    const path = ctx.paths.get(flowId) ?? [];
    const at = path.indexOf(saga.id);
    if (at >= 0) {
      const chain = path
        .slice(at + 1)
        .map((id) => candidates.find((e) => e.target === id))
        .filter((e): e is CompiledEdge => e !== undefined);
      if (chain.length > 0) return chain;
    }
    return candidates;
  }

  function sagaTimeline(flowId: string, flowName: string, saga: CompiledNode): TransactionTimeline {
    const orchestrated = isOrchestrator(saga);
    const steps = stepEdges(flowId, saga);
    const n = steps.length;
    const notes: string[] = [];
    const ev = ctx.events.find(
      (x): x is ChaosEvent & { kind: 'sagaStepFailure' } =>
        x.kind === 'sagaStepFailure' && x.nodeId === saga.id,
    );
    let selectedRun = 0;
    if (ev) {
      if (n === 0) notes.push(`"Saga step fails" targets ${saga.label}, which has no steps.`);
      else {
        selectedRun = Math.min(ev.step, n);
        if (ev.step > n)
          notes.push(
            `The chaos event fails step ${ev.step}, but the saga has ${n}: step ${n} fails instead.`,
          );
      }
    }
    if (n === 0)
      notes.push(
        orchestrated
          ? 'No participant services (sync edges) connected to the orchestrator.'
          : 'No participants subscribed to the channel.',
      );
    const durations = steps.map((e) => ctx.edgeMs(e.id) + callMs(e.target));
    const delivery = orchestrated ? 0 : (num(saga, 'deliveryDelayMs') ?? 0) + own(saga.id);
    const runs: TxnRun[] = [];
    for (let fail = 0; fail <= n; fail++)
      runs.push(sagaRun(saga, steps, durations, delivery, fail));
    for (const [i, e] of steps.entries()) {
      const retries = e.config.retries ?? 0;
      if (retries > 0 && e.config.timeoutMs !== undefined)
        notes.push(
          `Step ${i + 1} (${label(e.target)}) retries ${retries}× after a ${fmt(e.config.timeoutMs)} ms timeout: ` +
            (e.config.idempotencyKey
              ? 'its idempotency key lets the service apply a repeated call once.'
              : 'a retry after a timeout can repeat work the service already did (double charge). Turn on "Idempotency key".'),
        );
    }
    if (!orchestrated)
      notes.push('Choreography: no component knows the saga state; follow it by correlation id.');
    const lanes = lanesOf(runs, [saga.id, ...steps.map((e) => e.target)]);
    return {
      id: `${flowId}:${saga.id}`,
      flowId,
      flowName,
      sagaNodeId: saga.id,
      style: orchestrated ? 'orchestrated' : 'choreographed',
      steps: n,
      lanes,
      runs,
      selectedRun,
      ...(ev && n > 0 ? { eventId: ev.id } : {}),
      notes,
    };
  }

  function sagaRun(
    saga: CompiledNode,
    steps: readonly CompiledEdge[],
    d: readonly number[],
    delivery: number,
    fail: number,
  ): TxnRun {
    const spans: TxnSpan[] = [];
    const orchestrated = isOrchestrator(saga);
    let t = 0;
    let k = 0;
    const id = () => `s${k++}`;
    if (orchestrated) {
      const s = own(saga.id);
      spans.push({
        id: id(),
        lane: saga.id,
        kind: 'commit',
        label: 'Saga started (state saved)',
        startMs: 0,
        endMs: s,
        explain: `Orchestrator Wq + S = ${fmt(s)} ms`,
      });
      t = s;
    }
    const hop = (forStep: number) => {
      if (orchestrated) return;
      spans.push({
        id: id(),
        lane: saga.id,
        kind: 'event-delivery',
        label: `Event → ${label(steps[forStep - 1]?.target ?? '')}`,
        startMs: t,
        endMs: t + delivery,
        step: forStep,
        explain: `Delivery delay + channel publish = ${fmt(delivery)} ms`,
      });
      t += delivery;
    };
    const last = fail === 0 ? steps.length : fail;
    for (let i = 1; i <= last; i++) {
      const e = steps[i - 1] as CompiledEdge;
      const di = d[i - 1] ?? 0;
      hop(i);
      const failed = i === fail;
      spans.push({
        id: id(),
        lane: e.target,
        kind: failed ? 'failed-step' : 'step',
        label: failed ? `Step ${i} ${label(e.target)} fails` : `Step ${i} ${label(e.target)}`,
        startMs: t,
        endMs: t + di,
        step: i,
        explain: stepExplain(e, di),
      });
      if (!failed) outbox(e.target, t + di, spans, id, i);
      t += di;
    }
    for (let i = fail - 1; i >= 1; i--) {
      const e = steps[i - 1] as CompiledEdge;
      const di = d[i - 1] ?? 0;
      hop(i);
      spans.push({
        id: id(),
        lane: e.target,
        kind: 'compensation',
        label: `Undo step ${i} ${label(e.target)}`,
        startMs: t,
        endMs: t + di,
        step: i,
        explain: `Compensation = one more call to the same service ≈ step ${i}'s time: ${stepExplain(e, di)}`,
      });
      t += di;
    }
    return {
      ...(fail > 0 ? { failedStep: fail } : {}),
      outcome: fail > 0 ? 'compensated' : 'committed',
      doneMs: t,
      settledMs: Math.max(t, ...spans.map((s) => s.endMs)),
      spans,
    };
  }

  function stepExplain(e: CompiledEdge, di: number): string {
    return `network ${fmt(ctx.edgeMs(e.id))} ms + call ${label(e.target)} ${fmt(callMs(e.target))} ms (Wq + S, plus its own sync calls) = ${fmt(di)} ms`;
  }

  /** Outbox events committed by a call into `from` that ends at `commitMs`. */
  function outbox(
    from: string,
    commitMs: number,
    spans: TxnSpan[],
    id: () => string,
    step?: number,
  ): void {
    for (const { store, relay } of outboxStores(from)) {
      const r = node(relay.target);
      if (!r) continue;
      const tailing = str(r, 'mode') === 'log-tailing';
      const poll = num(r, 'pollIntervalMs') ?? 100;
      const rs = stats.get(r.id);
      const relayMs = (tailing ? 0 : poll / 2) + (rs?.wqMs ?? 0) + (rs?.responseMs.mean ?? 0);
      const s = step !== undefined ? { step } : {};
      spans.push({
        id: id(),
        lane: r.id,
        kind: 'outbox-relay',
        label: `Outbox row from ${label(store)} published`,
        startMs: commitMs,
        endMs: commitMs + relayMs,
        ...s,
        explain:
          `Row and event committed together in ${label(store)}; relay delay ≈ ${tailing ? '' : `${fmt(poll)}/2 + `}Wq + S = ${fmt(relayMs)} ms` +
          (tailing ? ' (log tailing)' : ' (polling)'),
      });
      const published = commitMs + relayMs;
      for (const e of out(r.id)) {
        const target = node(e.target);
        if (!target) continue;
        const net = ctx.edgeMs(e.id);
        if (target.category === 'messaging') {
          const bs = stats.get(target.id);
          const brokerMs = net + (bs?.responseMs.mean ?? 0);
          spans.push({
            id: id(),
            lane: target.id,
            kind: 'publish',
            label: `Event in ${target.label}`,
            startMs: published,
            endMs: published + brokerMs,
            ...s,
            explain: `network ${fmt(net)} ms + broker Wq + S ${fmt(bs?.responseMs.mean ?? 0)} ms = ${fmt(brokerMs)} ms`,
          });
          for (const c of out(target.id))
            consume(c, published + brokerMs, commitMs, poll, tailing, spans, id, s);
        } else consume(e, published, commitMs, poll, tailing, spans, id, s);
      }
    }
  }

  function consume(
    e: CompiledEdge,
    arriveAt: number,
    commitMs: number,
    poll: number,
    tailing: boolean,
    spans: TxnSpan[],
    id: () => string,
    s: { step?: number },
  ): void {
    const c = node(e.target);
    if (!c) return;
    const at = arriveAt + ctx.edgeMs(e.id);
    const cs = stats.get(c.id);
    let applyMs: number;
    if (c.behaviors.includes('projection')) {
      const batch = num(c, 'batchIntervalMs') ?? 0;
      const w = c.responseServiceMs?.write ?? c.serviceTimeMs.write;
      applyMs = batch / 2 + (cs?.wqMs ?? 0) + w;
      spans.push({
        id: id(),
        lane: c.id,
        kind: 'projection',
        label: `${c.label} updated`,
        startMs: at,
        endMs: at + applyMs,
        ...s,
        explain: `Projection lag ≈ batch ${fmt(batch)}/2 + Wq ${fmt(cs?.wqMs ?? 0)} + apply ${fmt(w)} ms = ${fmt(applyMs)} ms`,
      });
      spans.push({
        id: id(),
        lane: c.id,
        kind: 'stale-read',
        label: 'Reads here are stale',
        startMs: commitMs,
        endMs: at + applyMs,
        ...s,
        explain: `From the commit (${fmt(commitMs)} ms) to the projection update (${fmt(at + applyMs)} ms): a read here still shows the old state for ${fmt(at + applyMs - commitMs)} ms.`,
      });
    } else {
      applyMs = callMs(c.id);
      spans.push({
        id: id(),
        lane: c.id,
        kind: 'event-delivery',
        label: `${c.label} handles the event`,
        startMs: at,
        endMs: at + applyMs,
        ...s,
        explain: `network ${fmt(ctx.edgeMs(e.id))} ms, then ${c.label} ${fmt(applyMs)} ms`,
      });
    }
    // At-least-once: the next relay pass (or a restarted log reader) can publish it again.
    const again = at + applyMs + (tailing ? 0 : poll);
    const idem = e.config.idempotencyKey === true;
    spans.push({
      id: id(),
      lane: c.id,
      kind: 'duplicate',
      label: idem ? 'Redelivered: ignored (idempotency key)' : 'Redelivered: applied twice',
      startMs: again,
      endMs: again + (idem ? (cs?.responseMs.mean ?? 0) : applyMs),
      ...s,
      explain:
        `The outbox delivers at least once: a relay that crashes after publishing, before marking the row sent, publishes it again ${tailing ? 'when it restarts' : `at the next poll (+${fmt(poll)} ms)`}. ` +
        (idem
          ? 'The consumer edge carries an idempotency key, so the repeat is recognised and dropped.'
          : 'No idempotency key on this edge: the consumer applies it again (double count). Turn on "Idempotency key".'),
    });
  }

  function outboxOnlyTimeline(
    flowId: string,
    flowName: string,
    store: CompiledNode,
  ): TransactionTimeline {
    const spans: TxnSpan[] = [];
    let k = 0;
    const id = () => `s${k++}`;
    const w =
      (stats.get(store.id)?.wqMs ?? 0) +
      (store.responseServiceMs?.write ?? store.serviceTimeMs.write);
    spans.push({
      id: id(),
      lane: store.id,
      kind: 'commit',
      label: 'Row + outbox row committed',
      startMs: 0,
      endMs: w,
      explain: `One local transaction: Wq + S_write = ${fmt(w)} ms (t = 0 when the write reaches ${store.label})`,
    });
    outbox(store.id, w, spans, id);
    const run: TxnRun = {
      outcome: 'committed',
      doneMs: w,
      settledMs: Math.max(...spans.map((s) => s.endMs)),
      spans,
    };
    return {
      id: `${flowId}:${store.id}`,
      flowId,
      flowName,
      style: 'none',
      steps: 0,
      lanes: lanesOf([run], [store.id]),
      runs: [run],
      selectedRun: 0,
      notes: [],
    };
  }

  function lanesOf(runs: readonly TxnRun[], first: readonly string[]) {
    const order: string[] = [];
    for (const id of [...first, ...runs.flatMap((r) => r.spans.map((s) => s.lane))])
      if (!order.includes(id)) order.push(id);
    return order.map((nodeId) => ({ nodeId, label: label(nodeId) }));
  }
}

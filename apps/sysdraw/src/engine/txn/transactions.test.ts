/**
 * M03 — transaction and consistency timeline: saga steps, a failure at step N with the
 * compensations in reverse, outbox relay delay, read-model staleness and duplicate delivery.
 */
import { describe, expect, it } from 'vitest';
import { type ChaosEvent, type EdgeConfig, SimResultSchema, type SimResult } from '@/core';
import { registry } from '@/registry';
import { simulate } from '../simulate';
import { edge, flow, graph, node, scenario } from '../test-fixtures';

function n(id: string, defId: string, config: Record<string, unknown> = {}, replicas = 1) {
  const def = registry.require(defId, 'component');
  return node(id, defId, replicas, config, def.instanceTypes[0]?.id ?? 'small');
}
function e(source: string, target: string, config: EdgeConfig = {}, sync = true) {
  return { ...edge(source, target, sync), config };
}
function run(g: ReturnType<typeof graph>, events: ChaosEvent[] = [], flows = [flow('order', [])]) {
  const r: SimResult = simulate({ graph: g, scenario: scenario(100, flows, { events }) }, registry);
  expect(SimResultSchema.safeParse(r).success).toBe(true);
  return r;
}
const close = (a: number | undefined, b: number, tol = 1e-9) =>
  expect(Math.abs((a ?? NaN) - b), `${a} vs ${b}`).toBeLessThanOrEqual(tol);

// Order saga: create order → reserve stock → book courier → charge payment.
const STEPS = ['orders', 'inventory', 'shipping', 'payments'];
const sagaNodes = (orchestrator = 'microservices.saga-orchestrator') => [
  n('c', 'client.app'),
  n('saga', orchestrator, { stepFailureRate: 0, durableState: false }),
  ...STEPS.map((s) => n(s, 'compute.app-server', {}, 4)),
];
const sagaEdges = [e('c', 'saga'), ...STEPS.map((s) => e('saga', s))];
const failPayment: ChaosEvent = {
  id: 'evt_pay',
  kind: 'sagaStepFailure',
  atSec: 0,
  nodeId: 'node_saga',
  step: 4,
};

describe('Saga timeline (orchestrated)', () => {
  it('happy path: 4 steps one after another, nothing undone', () => {
    const r = run(graph(sagaNodes(), sagaEdges));
    const t = r.transactions?.[0];
    expect(t?.style).toBe('orchestrated');
    expect(t?.steps).toBe(4);
    expect(t?.runs).toHaveLength(5); // happy + fail at 1..4
    expect(t?.selectedRun).toBe(0);
    const run0 = t!.runs[0]!;
    expect(run0.outcome).toBe('committed');
    const steps = run0.spans.filter((s) => s.kind === 'step');
    expect(steps.map((s) => s.lane)).toEqual(STEPS.map((s) => `node_${s}`));
    for (let i = 1; i < steps.length; i++) close(steps[i]!.startMs, steps[i - 1]!.endMs);
    expect(run0.spans.some((s) => s.kind === 'compensation')).toBe(false);
  });

  it('payment (step 4) fails: the 3 compensations run in reverse order', () => {
    const r = run(graph(sagaNodes(), sagaEdges), [failPayment]);
    const t = r.transactions![0]!;
    expect(t.selectedRun).toBe(4);
    expect(t.eventId).toBe('evt_pay');
    const sel = t.runs[t.selectedRun]!;
    expect(sel.outcome).toBe('compensated');
    expect(sel.failedStep).toBe(4);
    const failed = sel.spans.find((s) => s.kind === 'failed-step');
    expect(failed?.lane).toBe('node_payments');
    const comps = sel.spans.filter((s) => s.kind === 'compensation');
    expect(comps.map((s) => s.lane)).toEqual(['node_shipping', 'node_inventory', 'node_orders']);
    expect(comps.map((s) => s.step)).toEqual([3, 2, 1]);
    // they start after the failure and do not overlap
    close(comps[0]!.startMs, failed!.endMs);
    for (let i = 1; i < comps.length; i++) close(comps[i]!.startMs, comps[i - 1]!.endMs);
    // a compensation costs the same call as its forward step
    const fwd = (lane: string) => sel.spans.find((s) => s.kind === 'step' && s.lane === lane)!;
    for (const c of comps) close(c.endMs - c.startMs, fwd(c.lane).endMs - fwd(c.lane).startMs);
    close(sel.doneMs, comps[2]!.endMs);
  });

  it('a step number beyond the saga fails the last step, with a note', () => {
    const r = run(graph(sagaNodes(), sagaEdges), [{ ...failPayment, step: 9 }]);
    const t = r.transactions![0]!;
    expect(t.selectedRun).toBe(4);
    expect(t.notes.join(' ')).toContain('step 4 fails instead');
  });

  it('retried steps without an idempotency key get a warning note', () => {
    const edges = [...sagaEdges.slice(0, 4), e('saga', 'payments', { retries: 2, timeoutMs: 500 })];
    const t = run(graph(sagaNodes(), edges)).transactions![0]!;
    expect(t.notes.join(' ')).toContain('Idempotency key');
  });
});

describe('Saga timeline (choreographed)', () => {
  it('every step and compensation waits for an event delivery first', () => {
    const r = run(graph(sagaNodes('microservices.saga-choreography'), sagaEdges), [failPayment]);
    const t = r.transactions![0]!;
    expect(t.style).toBe('choreographed');
    const sel = t.runs[4]!;
    const deliveries = sel.spans.filter((s) => s.kind === 'event-delivery');
    expect(deliveries).toHaveLength(4 + 3);
    expect(sel.spans.filter((s) => s.kind === 'compensation').map((s) => s.step)).toEqual([
      3, 2, 1,
    ]);
  });
});

describe('Outbox, read model and duplicates', () => {
  const outboxNodes = (idem: boolean, relay: Record<string, unknown> = {}) => ({
    nodes: [
      n('c', 'client.app'),
      n('svc', 'compute.app-server', {}, 4),
      n('db', 'database.postgres'),
      n('relay', 'microservices.outbox-relay', { pollIntervalMs: 200, ...relay }),
      n('bus', 'messaging.kafka'),
      n('view', 'database.read-model', { batchIntervalMs: 50 }),
    ],
    edges: [
      e('c', 'svc'),
      e('svc', 'db'),
      e('db', 'relay', {}, false),
      e('relay', 'bus', {}, false),
      e('bus', 'view', idem ? { idempotencyKey: true } : {}, false),
    ],
  });

  it('commit → relay (poll/2 + Wq + S) → broker → projection; reads stale until applied', () => {
    const { nodes, edges } = outboxNodes(false);
    const r = run(graph(nodes, edges), [], [flow('w', ['c', 'svc', 'db'], 'write')]);
    const t = r.transactions?.[0];
    expect(t?.style).toBe('none');
    const spans = t!.runs[0]!.spans;
    const commit = spans.find((s) => s.kind === 'commit')!;
    const relay = spans.find((s) => s.kind === 'outbox-relay')!;
    close(relay.startMs, commit.endMs);
    // polling every 200 ms ⇒ ≥ 100 ms waiting for the next poll
    expect(relay.endMs - relay.startMs).toBeGreaterThanOrEqual(100);
    const pub = spans.find((s) => s.kind === 'publish')!;
    close(pub.startMs, relay.endMs);
    const proj = spans.find((s) => s.kind === 'projection')!;
    expect(proj.lane).toBe('node_view');
    // batch 50/2 = 25 ms + Wq + S_write
    expect(proj.endMs - proj.startMs).toBeGreaterThanOrEqual(25);
    const stale = spans.find((s) => s.kind === 'stale-read')!;
    close(stale.startMs, commit.endMs);
    close(stale.endMs, proj.endMs);
    const dup = spans.find((s) => s.kind === 'duplicate')!;
    close(dup.startMs, proj.endMs + 200);
    expect(dup.label).toContain('applied twice');
  });

  it('an idempotency key on the consumer edge drops the redelivery; log tailing has no poll wait', () => {
    const { nodes, edges } = outboxNodes(true, { mode: 'log-tailing' });
    const r = run(graph(nodes, edges), [], [flow('w', ['c', 'svc', 'db'], 'write')]);
    const spans = r.transactions![0]!.runs[0]!.spans;
    const relay = spans.find((s) => s.kind === 'outbox-relay')!;
    expect(relay.endMs - relay.startMs).toBeLessThan(100);
    expect(spans.find((s) => s.kind === 'duplicate')!.label).toContain('ignored');
  });

  it('a saga step that writes through an outbox publishes after that step', () => {
    const g = graph(
      [...sagaNodes(), n('db', 'database.postgres'), n('relay', 'microservices.outbox-relay')],
      [...sagaEdges, e('orders', 'db'), e('db', 'relay', {}, false)],
    );
    const sel = run(g).transactions![0]!.runs[0]!;
    const step1 = sel.spans.find((s) => s.kind === 'step' && s.step === 1)!;
    const relay = sel.spans.find((s) => s.kind === 'outbox-relay')!;
    close(relay.startMs, step1.endMs);
    expect(relay.step).toBe(1);
  });

  it('boards without sagas or outboxes have no transactions', () => {
    const g = graph([n('c', 'client.app'), n('svc', 'compute.app-server')], [e('c', 'svc')]);
    expect(run(g).transactions).toBeUndefined();
  });
});

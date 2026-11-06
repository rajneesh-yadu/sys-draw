/**
 * M02 — microservice pattern components and resilience settings, with hand-computed values.
 * Service times come from the registry files (app server: read 20 ms; Postgres: read 2 / write 4).
 */
import { describe, expect, it } from 'vitest';
import { type EdgeConfig, SimResultSchema, type SimResult } from '@/core';
import { registry } from '@/registry';
import { replayedEvents } from './behaviors/eventStore';
import { POLL_QUERY_MS } from './behaviors/outboxRelay';
import { projectionLagMs } from './behaviors/projection';
import { sagaStats } from './behaviors/lib/saga';
import { compile } from './model/compile';
import { bulkheadRejection, evaluate } from './model/evaluate';
import { generateLoad } from './model/load';
import { route } from './model/route';
import { DEFAULT_ENGINE_OPTIONS, type CompiledNode } from './model/types';
import { erlangB } from './queueing/mmc';
import { simulate } from './simulate';
import { edge, flow, graph, node, scenario } from './test-fixtures';

function close(actual: number | undefined, expected: number, tol = 0.01) {
  expect(actual).toBeDefined();
  const a = actual as number;
  const err = expected === 0 ? Math.abs(a) : Math.abs(a - expected) / Math.abs(expected);
  expect(err, `${a} vs ${expected}`).toBeLessThanOrEqual(tol);
}

/** A node of a real component on its first instance type. */
function n(id: string, defId: string, config: Record<string, unknown> = {}, replicas = 1) {
  const def = registry.require(defId, 'component');
  return node(id, defId, replicas, config, def.instanceTypes[0]?.id ?? 'small');
}

function e(source: string, target: string, config: EdgeConfig = {}, sync = true) {
  return { ...edge(source, target, sync), config };
}

function one(defId: string, config: Record<string, unknown> = {}): CompiledNode {
  const m = compile(graph([n('x', defId, config)], []), registry);
  expect(m.issues).toEqual([]);
  return m.nodes.get('node_x') as CompiledNode;
}

function run(g: ReturnType<typeof graph>, sc: ReturnType<typeof scenario>): SimResult {
  const r = simulate({ graph: g, scenario: sc }, registry);
  expect(SimResultSchema.safeParse(r).success).toBe(true);
  return r;
}

const rpsOf = (r: SimResult, id: string) => r.perNode[`node_${id}`]?.rpsIn;

/** Steps 1–6 without the result packaging, to read NodeStats (mean response time). */
function evalOf(g: ReturnType<typeof graph>, sc: ReturnType<typeof scenario>) {
  const model = compile(g, registry);
  const plan = route(generateLoad(sc), model, DEFAULT_ENGINE_OPTIONS);
  return evaluate(model, plan.flows, DEFAULT_ENGINE_OPTIONS, sc.durationSec);
}

describe('saga math', () => {
  it('3 steps, p = 0.1: success, expected compensations and calls per step', () => {
    // P(success) = 0.9³ = 0.729; fail at 2: 0.09 × 1 comp; at 3: 0.081 × 2 ⇒ E = 0.252.
    // step 1: 0.729 + 0.1 + 2·0.09 + 2·0.081 = 1.171; step 2: 0.729 + 0.09 + 2·0.081 = 0.981;
    // step 3: 0.729 + 0.081 = 0.81.
    const s = sagaStats(3, 0.1);
    close(s.success, 0.729, 1e-12);
    close(s.compensations, 0.252, 1e-12);
    s.visits.forEach((v, i) => close(v, [1.171, 0.981, 0.81][i] as number, 1e-12));
  });
});

describe('Saga orchestrator (sagaOrchestrator)', () => {
  const nodes = [
    n('c', 'client.app'),
    n('o', 'microservices.saga-orchestrator', { stepFailureRate: 0.1, durableState: false }),
    n('a', 'compute.app-server', {}, 4),
    n('b', 'compute.app-server', {}, 4),
    n('s', 'compute.app-server', {}, 4),
  ];
  const edges = [e('c', 'o'), e('o', 'a'), e('o', 'b'), e('o', 's')];

  it('inferred flow: compensations load the earlier steps again', () => {
    const r = run(graph(nodes, edges), scenario(1000, [flow('f', [])]));
    close(rpsOf(r, 'a'), 1171);
    close(rpsOf(r, 'b'), 981);
    close(rpsOf(r, 's'), 810);
    expect(r.perNode.node_o?.explain.saga).toContain('E[compensations]');
  });

  it('explicit path: the chain after the orchestrator becomes its steps, on its own edges', () => {
    const r = run(
      graph(nodes, edges),
      scenario(1000, [flow('f', ['c', 'o', 'a', 'b', 's'], 'write')]),
    );
    close(rpsOf(r, 'a'), 1171);
    close(rpsOf(r, 's'), 810);
    // calls go over the orchestrator's edges (o → b), not a → b (which does not exist)
    close(r.perEdge.edge_o_b?.rps, 981);
  });

  it('the caller waits for every step: p = 0 ⇒ latency ≈ orchestrator + 3 step calls', () => {
    const ok = n('o', 'microservices.saga-orchestrator', {
      stepFailureRate: 0,
      durableState: false,
    });
    const r = run(graph([nodes[0]!, ok, ...nodes.slice(2)], edges), scenario(100, [flow('f', [])]));
    const steps = ['a', 'b', 's'].reduce(
      (t, id) => t + (r.perNode[`node_${id}`]?.latencyMs.p50 ?? 0),
      0,
    );
    expect(r.perFlow.flow_f?.p50).toBeGreaterThan(steps * 0.9);
  });
});

describe('Saga choreography (sagaChoreography)', () => {
  it('the caller only waits for the publish; the chain still loads every participant', () => {
    const g = graph(
      [
        n('c', 'client.app'),
        n('bus', 'microservices.saga-choreography', { stepFailureRate: 0 }),
        n('a', 'compute.app-server', {}, 4),
        n('b', 'compute.app-server', {}, 4),
      ],
      [e('c', 'bus'), e('bus', 'a'), e('bus', 'b')],
    );
    const r = run(g, scenario(1000, [flow('f', [])]));
    close(rpsOf(r, 'a'), 1000);
    close(rpsOf(r, 'b'), 1000);
    expect(r.perFlow.flow_f?.p50).toBeLessThan(10); // app servers take ≥ 20 ms each
    expect(r.perNode.node_bus?.explain.saga).toContain('2 services react');
  });
});

describe('Transactional outbox relay (outboxRelay)', () => {
  it('polling adds the per-batch query to each event; log tailing does not', () => {
    // S = 1 ms; + 5 ms ÷ 50 rows = 1.1 ms.
    close(
      one('microservices.outbox-relay', { batchSize: 50 }).serviceTimeMs.write,
      1 + POLL_QUERY_MS / 50,
      1e-12,
    );
    expect(one('microservices.outbox-relay', { mode: 'log-tailing' }).serviceTimeMs.write).toBe(1);
  });

  it('runs off the request path: the write flow latency equals the path without it', () => {
    const base = [
      n('c', 'client.app'),
      n('api', 'compute.app-server', {}, 4),
      n('db', 'database.postgres'),
    ];
    const withRelay = graph(
      [...base, n('relay', 'microservices.outbox-relay'), n('k', 'messaging.kafka')],
      [e('c', 'api'), e('api', 'db'), e('db', 'relay'), e('relay', 'k')],
    );
    const r = run(withRelay, scenario(500, [flow('w', ['c', 'api', 'db', 'relay', 'k'], 'write')]));
    const plain = run(
      graph(base, [e('c', 'api'), e('api', 'db')]),
      scenario(500, [flow('w', ['c', 'api', 'db'], 'write')]),
    );
    close(r.perFlow.flow_w?.p99, plain.perFlow.flow_w?.p99 ?? 0, 1e-6);
    close(rpsOf(r, 'relay'), 500);
    close(rpsOf(r, 'k'), 500);
    expect(r.perNode.node_relay?.explain.outbox).toContain('off the request path');
  });
});

describe('CQRS (cqrsCommand + projection) and event store', () => {
  it('event store reads replay events; snapshots cap the replay', () => {
    // no snapshots: 1 + 50 × 0.05 = 3.5 ms. Snapshot every 10: min(50, 4.5) events + 1 snapshot read
    // ⇒ 2 × 1 + 4.5 × 0.05 = 2.225 ms. Appends stay 1.5 ms.
    expect(one('database.event-store').serviceTimeMs).toEqual({ read: 3.5, write: 1.5 });
    const snap = one('database.event-store', { snapshotEvery: 10 });
    expect(replayedEvents(snap)).toEqual({ events: 4.5, snapshot: true });
    close(snap.serviceTimeMs.read, 2.225, 1e-12);
  });

  it('projection updates are async for the writer; the read model reports its lag', () => {
    expect(projectionLagMs(1000, 0, 2)).toBe(502);
    const g = graph(
      [
        n('c', 'client.app'),
        n('cmd', 'microservices.cqrs-command', {}, 4),
        n('rm', 'database.read-model', { batchIntervalMs: 1000 }),
      ],
      [e('c', 'cmd'), e('cmd', 'rm')],
    );
    const r = run(g, scenario(200, [flow('w', ['c', 'cmd', 'rm'], 'write')]));
    close(rpsOf(r, 'rm'), 200);
    // the writer waits for the command handler only (S_w = 10 ms × 1.5 rich-domain = 15 ms)
    expect(r.perFlow.flow_w?.p50).toBeLessThan(r.perNode.node_cmd?.latencyMs.p99 ?? 0);
    expect(r.perNode.node_rm?.explain.staleness).toContain('Projection lag ≈ batch 1000/2');
    expect(r.perNode.node_cmd?.explain.cqrs).toContain('1 read model(s)');
  });
});

describe('Service registry and config server (inbound share)', () => {
  it('only cache misses reach them', () => {
    const g = graph(
      [
        n('c', 'client.app'),
        n('api', 'compute.app-server', {}, 4),
        n('reg', 'microservices.service-registry'),
        n('cfg', 'microservices.config-server'),
      ],
      [e('c', 'api'), e('api', 'reg'), e('api', 'cfg')],
    );
    const r = run(g, scenario(1000, [flow('f', [])]));
    close(rpsOf(r, 'reg'), 1000 * (1 - 0.99)); // 10 lookups/s
    close(rpsOf(r, 'cfg'), 1000 * (1 - 0.999)); // 1 read/s
    // stale window = 30 s × 3 + 30 s
    expect(r.perNode.node_reg?.explain.discovery).toContain('= 120 s');
  });
});

describe('Dead-letter queue (deadLetter)', () => {
  it('receives only the failed share, asynchronously, and piles up', () => {
    const g = graph(
      [
        n('c', 'client.app'),
        n('w', 'compute.app-server', {}, 4),
        n('dlq', 'messaging.dead-letter-queue', { failedShare: 0.01 }),
      ],
      [e('c', 'w'), e('w', 'dlq')],
    );
    const r = run(g, scenario(1000, [flow('f', [])]));
    close(rpsOf(r, 'dlq'), 10);
    close(r.perNode.node_dlq?.queueDepth, 10 * 60); // 10 msg/s × 60 s
    const plain = run(graph(g.nodes.slice(0, 2), [e('c', 'w')]), scenario(1000, [flow('f', [])]));
    close(r.perFlow.flow_f?.p99, plain.perFlow.flow_f?.p99 ?? 0, 1e-6);
  });
});

describe('Strangler facade (strangler)', () => {
  const backends = [
    n('legacy', 'compute.app-server', {}, 8),
    n('n1', 'compute.app-server', {}, 4),
    n('n2', 'compute.app-server', {}, 4),
  ];

  it('splits by migrated share: legacy 70 %, the new services 15 % each', () => {
    const g = graph(
      [
        n('c', 'client.app'),
        n('f', 'microservices.strangler-facade', { migratedShare: 0.3, legacyLabel: 'legacy' }),
        ...backends,
      ],
      // the legacy edge is not first: found by label
      [e('c', 'f'), e('f', 'n1'), e('f', 'legacy'), e('f', 'n2')],
    );
    const r = run(g, scenario(1000, [flow('r', [])]));
    close(rpsOf(r, 'legacy'), 700);
    close(rpsOf(r, 'n1'), 150);
    close(rpsOf(r, 'n2'), 150);
    expect(r.perNode.node_f?.explain.strangler).toContain('"legacy"');
  });

  it('no label match ⇒ the first connection is the legacy system', () => {
    const g = graph(
      [
        n('c', 'client.app'),
        n('f', 'microservices.strangler-facade', { migratedShare: 0.5, legacyLabel: 'nope' }),
        ...backends.slice(0, 2),
      ],
      [e('c', 'f'), e('f', 'n1'), e('f', 'legacy')],
    );
    const r = run(g, scenario(1000, [flow('r', [])]));
    close(rpsOf(r, 'n1'), 500);
    close(rpsOf(r, 'legacy'), 500);
  });
});

describe('BFF and sidecar', () => {
  it('BFF explains the client round trips it saves', () => {
    const g = graph(
      [
        n('c', 'client.app'),
        n('bff', 'microservices.bff', {}, 2),
        n('a', 'compute.app-server', {}, 2),
        n('b', 'compute.app-server', {}, 2),
        n('d', 'database.postgres'),
      ],
      [e('c', 'bff'), e('bff', 'a'), e('bff', 'b'), e('bff', 'd')],
    );
    const r = run(g, scenario(100, [flow('r', [])]));
    expect(r.perNode.node_bff?.explain.bff).toContain('saves 2 round trip(s)');
  });

  it('sidecar: mTLS and telemetry scale its per-call work (configPerf)', () => {
    // 0.3 ms × 1.4 × 1.15 = 0.483 ms
    close(one('microservices.sidecar').serviceTimeMs.read, 0.3 * 1.4 * 1.15, 1e-12);
    expect(one('microservices.sidecar', { mtls: false, telemetry: false }).serviceTimeMs.read).toBe(
      0.3,
    );
  });
});

describe('Bulkhead on edges (Erlang B)', () => {
  it('ErlangB(5, 5) by hand', () => {
    // (5⁵/5!) ÷ Σ_{k=0..5} 5^k/k! = 26.0417 ÷ 91.4167 = 0.28487
    close(bulkheadRejection(5, 5), 26.041_666_7 / 91.416_666_7, 1e-6);
  });

  it('rejects the overflow, protects the target, and is a fixed point of its own load', () => {
    const K = 10;
    const g = graph(
      [
        n('c', 'client.app'),
        n('api', 'compute.app-server', {}, 4),
        n('dep', 'compute.app-server', {}, 4),
      ],
      [e('c', 'api'), e('api', 'dep', { bulkheadMaxConcurrent: K })],
    );
    const r = run(g, scenario(1000, [flow('f', [])]));
    const edgeErr = r.perEdge.edge_api_dep?.errorRate ?? 0;
    expect(edgeErr).toBeGreaterThan(0.3); // 1000 rps × ~20 ms = ~20 calls in flight > 10 slots
    // the target only sees what got through
    close(rpsOf(r, 'dep'), 1000 * (1 - edgeErr), 1e-3);
    // P_B = ErlangB(K, attempts × T̄ / 1000) with T̄ = dep's mean response at that load
    const ev = evalOf(g, scenario(1000, [flow('f', [])]));
    const T = ev.stats.get('node_dep')?.responseMs.mean ?? 0;
    close(ev.bulkheadReject.get('edge_api_dep'), edgeErr, 1e-9);
    close(edgeErr, erlangB(K, (1000 * T) / 1000), 1e-3);
    close(r.perFlow.flow_f?.errorRate, edgeErr, 1e-3);
    expect(r.perEdge.edge_api_dep?.explain.bulkhead).toContain(`ErlangB(${K}`);
  });
});

describe('Idempotency key on write edges', () => {
  const build = (idempotencyKey: boolean, timeoutMs: number) =>
    graph(
      [n('c', 'client.app'), n('api', 'compute.app-server', {}, 4), n('db', 'database.postgres')],
      [e('c', 'api'), e('api', 'db', { timeoutMs, retries: 2, idempotencyKey })],
    );

  it('retries after timeouts duplicate writes unless the edge carries a key', () => {
    const sc = scenario(500, [flow('w', ['c', 'api', 'db'], 'write')]);
    const r = run(build(false, 20), sc);
    const T = evalOf(build(false, 20), sc).stats.get('node_db')?.responseMs.mean ?? 0;
    // P_to = e^(−τ/T); a = 1 − P_to; A = (1 − P_to³)/a; retries = λ(A − 1); timed out = λ·A·P_to
    const P = Math.exp(-20 / T);
    const A = (1 - P ** 3) / (1 - P);
    const dup = Math.min(500 * (A - 1), 500 * A * P);
    const text = r.perEdge.edge_api_db?.explain.idempotency ?? '';
    const shown = Number(/= ([\d.,]+) duplicate writes\/s/.exec(text)?.[1]?.replace(/,/g, ''));
    expect(dup).toBeGreaterThan(10); // not a retry storm: some timeouts, most calls answer
    close(shown, dup, 0.02);
    expect(run(build(true, 20), sc).perEdge.edge_api_db?.explain.idempotency).toContain(
      'carry an idempotency key',
    );
  });
});

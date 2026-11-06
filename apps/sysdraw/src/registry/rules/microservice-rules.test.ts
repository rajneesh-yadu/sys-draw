/**
 * M04 — microservice anti-pattern rules on the real registry. Done-when: every rule has a failing
 * fixture (it reports) and a passing fixture (it stays quiet); rules with a one-click fix are
 * checked to pass once the fix plan is applied.
 */
import { describe, expect, it } from 'vitest';
import type { EdgeInstance, Graph, NodeInstance, Scenario, SimResult } from '@/core';
import { registry } from '../index';
import type { FixPlan, RuleContext, RuleDefinition } from '../schemas';

// ---------- fixture builders ----------

function node(id: string, defId: string, label = id, config: Record<string, unknown> = {}) {
  const def = registry.require(defId, 'component');
  return {
    id: `node_${id}`,
    defId,
    label,
    position: { x: 0, y: 0 },
    config: { ...def.defaults, ...config },
    scaling: { replicas: 2, instanceType: def.instanceTypes[0]!.id },
  } satisfies NodeInstance;
}
function edge(
  s: string,
  t: string,
  config: EdgeInstance['config'] = {},
  sync = true,
): EdgeInstance {
  return {
    id: `edge_${s}_${t}`,
    source: `node_${s}`,
    target: `node_${t}`,
    protocolStack: ['tcp', 'tls13', 'http2'],
    sync,
    config,
  };
}
function ctx(g: Graph, extra: { scenario?: Scenario; result?: SimResult } = {}): RuleContext {
  return {
    graph: g,
    ...extra,
    components: { get: (id) => registry.get(id, 'component') },
    protocols: { get: (id) => registry.get(id, 'protocol') },
  };
}
const rule = (id: string) => registry.require(id, 'rule') as RuleDefinition;
const check = (id: string, c: RuleContext) => rule(id).check(c);

/** Applies a fix plan structurally (the app maps it onto store commands). */
function applyPlan(g: Graph, plan: FixPlan): Graph {
  const out = structuredClone(g);
  let seq = 0;
  for (const s of plan.steps) {
    if (s.kind === 'setEdgeConfig') {
      out.edges = out.edges.map((e) =>
        e.id === s.edgeId
          ? { ...e, config: { ...e.config, ...s.config } as EdgeInstance['config'] }
          : e,
      );
    } else if (s.kind === 'addNode') {
      const id = `fix${++seq}`;
      out.nodes.push(node(id, s.defId, s.label));
      for (const from of s.connectFrom)
        out.edges.push({ ...edge('x', id), id: `edge_fix${seq}`, source: from });
    } else throw new Error(`step ${s.kind} not used by the M04 rules`);
  }
  return out;
}
/** The rule reports something; applying the fix of its first finding makes it quiet. */
function expectFixClears(id: string, c: RuleContext): FixPlan {
  const [f] = check(id, c);
  expect(f).toBeDefined();
  const plan = rule(id).fix!(c, f!)!;
  expect(plan.steps.length).toBeGreaterThan(0);
  expect(check(id, { ...c, graph: applyPlan(c.graph, plan) })).toEqual([]);
  return plan;
}

const APP = 'compute.app-server';
const K8S = 'compute.kubernetes';
const PG = 'database.postgres';
const GW = 'network.api-gateway';
const STREAM = 'messaging.stream';
const DLQ = 'messaging.dead-letter-queue';
const SAGA = 'microservices.saga-orchestrator';
const RELAY = 'microservices.outbox-relay';
const FACADE = 'microservices.strangler-facade';

const M04_RULES = [
  'rule.shared-database',
  'rule.distributed-monolith',
  'rule.chatty-services',
  'rule.no-dlq-on-consumer',
  'rule.non-idempotent-retried-writes',
  'rule.missing-timeouts',
  'rule.cyclic-service-dependencies',
];

type Part = NodeInstance | EdgeInstance;
/** A board from nodes and edges in any order. */
const board = (parts: Part[]): Graph => ({
  nodes: parts.filter((x): x is NodeInstance => 'defId' in x),
  edges: parts.filter((x): x is EdgeInstance => 'source' in x),
  groups: [],
});
/** Client → gateway → each entry service, so "callable" and "entry" checks see real callers. */
const front = (...ids: string[]): Part[] => [
  node('c', 'client.app'),
  node('gw', GW),
  edge('c', 'gw'),
  ...ids.map((id) => edge('gw', id)),
];
const svcs = (keys: string[], defId = APP) => keys.map((k) => node(k, defId, `Svc ${k}`));

const FIXTURES: Record<string, { failing: () => RuleContext; passing: () => RuleContext }> = {
  'rule.shared-database': {
    failing: () =>
      ctx(
        board([
          ...front('orders', 'pay'),
          node('orders', APP, 'Orders API'),
          node('pay', APP, 'Payments API'),
          node('db', PG, 'Shop DB'),
          edge('orders', 'db'),
          edge('pay', 'db'),
        ]),
      ),
    passing: () =>
      ctx(
        board([
          ...front('orders', 'pay'),
          node('orders', APP, 'Orders API'),
          node('pay', APP, 'Payments API'),
          node('odb', PG, 'Orders DB'),
          node('pdb', PG, 'Payments DB'),
          edge('orders', 'odb'),
          edge('pay', 'pdb'),
        ]),
      ),
  },
  'rule.distributed-monolith': {
    failing: () =>
      ctx(
        board([
          ...front('a'),
          ...svcs(['a', 'b', 'c', 'd']),
          edge('a', 'b'),
          edge('b', 'c'),
          edge('c', 'd'),
        ]),
      ),
    passing: () =>
      ctx(
        board([
          ...front('a'),
          ...svcs(['a', 'b', 'c', 'd']),
          node('q', STREAM),
          edge('a', 'b'),
          edge('b', 'c'),
          edge('c', 'q'),
          edge('q', 'd', {}, false), // the last service reacts to an event
        ]),
      ),
  },
  'rule.chatty-services': {
    failing: () => {
      const ks = ['a', 'b', 'c', 'd', 'e', 'f'];
      return ctx(
        board([
          ...front('api'),
          node('api', APP, 'Order API'),
          ...svcs(ks),
          ...ks.map((k) => edge('api', k)),
        ]),
      );
    },
    passing: () => {
      const ks = ['a', 'b', 'c', 'd', 'e'];
      return ctx(
        board([
          ...front('api'),
          node('api', APP, 'Order API'),
          ...svcs(ks),
          ...ks.map((k) => edge('api', k)),
        ]),
      );
    },
  },
  'rule.no-dlq-on-consumer': {
    failing: () =>
      ctx(
        board([node('q', STREAM, 'Events'), node('w', APP, 'Worker'), edge('q', 'w', {}, false)]),
      ),
    passing: () =>
      ctx(
        board([
          node('q', STREAM, 'Events'),
          node('w', APP, 'Worker'),
          node('dlq', DLQ, 'Worker DLQ'),
          edge('q', 'w', {}, false),
          edge('w', 'dlq', {}, false),
        ]),
      ),
  },
  'rule.non-idempotent-retried-writes': {
    failing: () =>
      ctx(
        board([node('a', APP, 'Orders'), node('b', APP, 'Stock'), edge('a', 'b', { retries: 2 })]),
      ),
    passing: () =>
      ctx(
        board([
          node('a', APP, 'Orders'),
          node('b', APP, 'Stock'),
          edge('a', 'b', { retries: 2, idempotencyKey: true }),
        ]),
      ),
  },
  'rule.missing-timeouts': {
    failing: () => ctx(board([node('s', SAGA, 'Saga'), node('b', APP, 'Stock'), edge('s', 'b')])),
    passing: () =>
      ctx(
        board([
          node('s', SAGA, 'Saga'),
          node('b', APP, 'Stock'),
          edge('s', 'b', { timeoutMs: 500 }),
        ]),
      ),
  },
  'rule.cyclic-service-dependencies': {
    failing: () =>
      ctx(
        board([
          node('a', APP, 'Orders'),
          node('b', APP, 'Payments'),
          node('c', APP, 'Fraud'),
          edge('a', 'b'),
          edge('b', 'c'),
          edge('c', 'a'),
        ]),
      ),
    passing: () =>
      ctx(
        board([
          node('a', APP, 'Orders'),
          node('b', APP, 'Payments'),
          node('c', APP, 'Fraud'),
          edge('a', 'b'),
          edge('b', 'c'),
          edge('a', 'c'),
        ]),
      ),
  },
};

describe('M04 microservice rules: catalog', () => {
  it('ships 7 documented rules, each with a failing and a passing fixture', () => {
    expect(Object.keys(FIXTURES).sort()).toEqual([...M04_RULES].sort());
    for (const id of M04_RULES) {
      const r = rule(id);
      expect(r.docs.summary.length, id).toBeGreaterThan(0);
      expect(r.docs.howToFix.length, id).toBeGreaterThan(0);
      expect(r.category, id).not.toBe('security');
      expect(r.tags, id).toContain('microservices');
    }
  });
});

describe.each(M04_RULES)('%s', (id) => {
  it('reports on the failing fixture, pointing at its own id and real elements', () => {
    const c = FIXTURES[id]!.failing();
    const found = check(id, c);
    expect(found.length).toBeGreaterThan(0);
    const ids = new Set([...c.graph.nodes, ...c.graph.edges].map((x) => x.id));
    for (const f of found) {
      expect(f.ruleId).toBe(id);
      expect(f.targetIds.length).toBeGreaterThan(0);
      for (const t of f.targetIds) expect(ids.has(t), t).toBe(true);
      expect(f.fix?.length).toBeGreaterThan(0);
    }
  });

  it('stays quiet on the passing fixture', () => {
    expect(check(id, FIXTURES[id]!.passing())).toEqual([]);
  });
});

describe('M04 rules: details', () => {
  it('shared-database: a service and its jobs are one owner; queue workers and relays are exempt', () => {
    const g = board([
      ...front('api', 'job'),
      node('api', APP, 'Orders API'),
      node('job', APP, 'Orders expiry job'), // same first word = same service
      node('cron', APP, 'Cleanup cron'), // nothing calls it: a scheduled job
      node('q', STREAM),
      node('w', APP, 'Indexer worker'), // fed only by the stream
      node('db', PG, 'Orders DB'),
      node('relay', RELAY, 'Outbox relay'),
      edge('api', 'db'),
      edge('job', 'db'),
      edge('cron', 'db'),
      edge('q', 'w', {}, false),
      edge('w', 'db'),
      edge('db', 'relay', {}, false),
    ]);
    expect(check('rule.shared-database', ctx(g))).toEqual([]);
  });

  it('distributed-monolith: 6 services is an error; a database is not a link in the chain', () => {
    const ks = ['a', 'b', 'c', 'd', 'e', 'f'];
    const g = board([...svcs(ks), ...ks.slice(1).map((k, i) => edge(ks[i]!, k))]);
    const [f] = check('rule.distributed-monolith', ctx(g));
    expect(f!.severity).toBe('error');
    expect(f!.title).toContain('6 services');
    expect(f!.message).toContain('99.4 %'); // 0.999⁶
    const viaDb = board([
      ...svcs(['a', 'b', 'c']),
      node('db', PG),
      edge('a', 'b'),
      edge('b', 'c'),
      edge('c', 'db'),
    ]);
    expect(check('rule.distributed-monolith', ctx(viaDb))).toEqual([]);
  });

  it('chatty-services: adds the measured calls per request when a result exists', () => {
    const c = FIXTURES['rule.chatty-services']!.failing();
    const perEdge = Object.fromEntries(
      c.graph.edges.filter((e) => e.source === 'node_api').map((e) => [e.id, { rps: 300 }]),
    );
    const result = {
      perNode: { node_api: { rpsIn: 100 } },
      perEdge,
      perFlow: {},
      system: { rps: 100, availability: 1, costPerMonth: 0, bottlenecks: [] },
      findings: [],
    } as unknown as SimResult;
    const [f] = check('rule.chatty-services', { ...c, result });
    expect(f!.title).toBe('A request to "Order API" triggers 6 service calls');
    expect(f!.message).toContain('18 service calls on average'); // 6 × 300 ÷ 100
  });

  it('no-dlq-on-consumer: fix adds a DLQ from the consumer; a DLQ on the broker also counts', () => {
    const plan = expectFixClears(
      'rule.no-dlq-on-consumer',
      FIXTURES['rule.no-dlq-on-consumer']!.failing(),
    );
    expect(plan.steps[0]).toMatchObject({ kind: 'addNode', defId: DLQ, connectFrom: ['node_w'] });
    const onBroker = board([
      node('q', 'messaging.queue', 'Jobs'),
      node('w', APP, 'Worker'),
      node('dlq', DLQ),
      edge('q', 'w', {}, false),
      edge('q', 'dlq', {}, false),
    ]);
    expect(check('rule.no-dlq-on-consumer', ctx(onBroker))).toEqual([]);
  });

  it('queue-without-consumer: a dead-letter queue is not expected to have a consumer', () => {
    expect(
      check('rule.queue-without-consumer', FIXTURES['rule.no-dlq-on-consumer']!.passing()),
    ).toEqual([]);
  });

  it('non-idempotent-retried-writes: retried reads are fine, payments are errors; fix sends the key', () => {
    const c = FIXTURES['rule.non-idempotent-retried-writes']!.failing();
    const reads: Scenario = {
      usersByRegion: { 'north-america': 1000 },
      flows: [
        {
          id: 'flow_r',
          name: 'r',
          share: 1,
          rpsPerUser: 1,
          path: [
            { nodeId: 'node_a', op: 'read' },
            { nodeId: 'node_b', op: 'read' },
          ],
        },
      ],
      peakMultiplier: 1,
      diurnal: false,
      payloadBytes: { req: 1, res: 1 },
      events: [],
      seed: 1,
      durationSec: 60,
    };
    expect(check('rule.non-idempotent-retried-writes', { ...c, scenario: reads })).toEqual([]);
    const pay = board([
      node('a', APP, 'Checkout'),
      node('b', APP, 'Card PSP'),
      edge('a', 'b', { retries: 1 }),
    ]);
    expect(check('rule.non-idempotent-retried-writes', ctx(pay))[0]!.severity).toBe('error');
    expect(expectFixClears('rule.non-idempotent-retried-writes', c).steps[0]).toMatchObject({
      config: { idempotencyKey: true },
    });
  });

  it('missing-timeouts: plain service → service calls are left to rule.no-timeout-sync-call', () => {
    const plain = board([node('a', APP), node('b', APP), edge('a', 'b')]);
    expect(check('rule.missing-timeouts', ctx(plain))).toEqual([]);
    expect(check('rule.no-timeout-sync-call', ctx(plain))).toHaveLength(1);
    const c = FIXTURES['rule.missing-timeouts']!.failing();
    expect(expectFixClears('rule.missing-timeouts', c).steps[0]).toMatchObject({
      config: { timeoutMs: 1000 },
    });
  });

  it('missing-timeouts: timeout × attempts at or above what the caller waits is inverted', () => {
    const inverted = board([
      node('gw', GW, 'Gateway', { timeoutMs: 3000 }),
      node('a', K8S, 'Orders'),
      node('b', K8S, 'Payments'),
      edge('gw', 'a'), // no edge timeout: the gateway's own timeoutMs is what the caller waits
      edge('a', 'b', { timeoutMs: 1500, retries: 1 }),
    ]);
    const [f] = check('rule.missing-timeouts', ctx(inverted));
    expect(f!.title).toBe('Orders → Payments outlives its caller’s timeout');
    expect(f!.message).toContain('1500 ms × 2 attempts = 3000 ms');
    const plan = expectFixClears('rule.missing-timeouts', ctx(inverted));
    expect(plan.steps[0]).toMatchObject({ config: { timeoutMs: 1200 } }); // 0.8 × 3000 ÷ 2
  });

  it('cyclic-service-dependencies: one finding per cycle; async edges do not count', () => {
    const two = board([
      ...svcs(['a', 'b', 'c', 'd']),
      edge('a', 'b'),
      edge('b', 'a'),
      edge('c', 'd'),
      edge('d', 'c'),
    ]);
    expect(check('rule.cyclic-service-dependencies', ctx(two))).toHaveLength(2);
    const viaEvent = board([...svcs(['a', 'b']), edge('a', 'b'), edge('b', 'a', {}, false)]);
    expect(check('rule.cyclic-service-dependencies', ctx(viaEvent))).toEqual([]);
  });

  it('no-idempotency-payments: an idempotency key on the incoming call guards the service', () => {
    const g = board([
      node('saga', SAGA, 'Saga'),
      node('pay', APP, 'Payments service'),
      edge('saga', 'pay', { timeoutMs: 500, retries: 2, idempotencyKey: true }),
    ]);
    expect(check('rule.no-idempotency-payments', ctx(g))).toEqual([]);
  });

  it('no-lb-before-replicas: a strangler facade is the balancer in front of what it routes to', () => {
    const g = board([node('f', FACADE, 'Facade'), node('m', APP, 'Monolith'), edge('f', 'm')]);
    expect(check('rule.no-lb-before-replicas', ctx(g))).toEqual([]);
  });
});
